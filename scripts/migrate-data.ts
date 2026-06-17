import { Pool } from "pg";
import { deriveShades } from "@/lib/colors";

/**
 * One-time, idempotent data migration: converts a v1 database (phase events)
 * into the v2 hierarchy (subprojects). Safe to run repeatedly — once there are
 * no `phase` events left, conversion is skipped.
 *
 * Run AFTER `npm run db:migrate` (which creates the subprojects table, the
 * subproject_id column, and the new enum values).
 *
 *   For each project:
 *     - phase events become Subprojects (dark→light shade ramp, in date order),
 *       EXCEPT marker-like phases (Code Freeze / Docs Ready) which become
 *       `milestone` events anchored to their start date.
 *     - non-phase, non-time_off events are re-parented to the subproject whose
 *       date range contains their start date.
 *     - time_off stays project-level.
 *     - "Agentic Frontend" gets the Bot icon; other icon-less projects get Folder.
 */

const MARKER_RE = /freeze|docs?\s*ready/i;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL not set");
  const needsSsl = /neon\.tech|vercel|sslmode=require|amazonaws/.test(connectionString);
  const pool = new Pool({
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });

  // Defensive: ensure the new enum values exist (no-op if already present).
  await pool.query("ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'milestone'");
  await pool.query("ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'reminder'");

  const { rows: projects } = await pool.query<{
    id: string;
    name: string;
    color: string;
    icon: string | null;
  }>("SELECT id, name, color, icon FROM projects");

  let convertedProjects = 0;
  let subCreated = 0;
  let markersConverted = 0;
  let reparented = 0;

  for (const project of projects) {
    // Set an icon if missing.
    if (!project.icon) {
      const icon = project.name === "Agentic Frontend" ? "Bot" : "Folder";
      await pool.query("UPDATE projects SET icon = $1 WHERE id = $2", [icon, project.id]);
    }

    const { rows: phases } = await pool.query<{
      id: string;
      title: string;
      start_date: string;
      end_date: string;
      notes: string;
    }>(
      "SELECT id, title, start_date, end_date, notes FROM events WHERE project_id = $1 AND type = 'phase' ORDER BY start_date ASC",
      [project.id],
    );

    if (phases.length > 0) {
      convertedProjects++;
      const bandPhases = phases.filter((p) => !MARKER_RE.test(p.title));
      const markerPhases = phases.filter((p) => MARKER_RE.test(p.title));

      // Band phases → subprojects (dark → light in date order).
      const shades = deriveShades(project.color, Math.max(1, bandPhases.length));
      for (let i = 0; i < bandPhases.length; i++) {
        const ph = bandPhases[i];
        await pool.query(
          `INSERT INTO subprojects (project_id, name, start_date, end_date, shade, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [project.id, ph.title, ph.start_date, ph.end_date, shades[i], i],
        );
        subCreated++;
        // Remove the original phase event (now represented as a subproject).
        await pool.query("DELETE FROM events WHERE id = $1", [ph.id]);
      }

      // Marker phases → milestone events anchored to their start date.
      for (const ph of markerPhases) {
        await pool.query(
          "UPDATE events SET type = 'milestone', end_date = start_date WHERE id = $1",
          [ph.id],
        );
        markersConverted++;
      }
    }

    // Re-parent contained events (skip time_off; only fill null links).
    const { rows: subs } = await pool.query<{
      id: string;
      start_date: string;
      end_date: string;
    }>("SELECT id, start_date, end_date FROM subprojects WHERE project_id = $1", [
      project.id,
    ]);

    if (subs.length > 0) {
      const { rows: evs } = await pool.query<{ id: string; start_date: string }>(
        "SELECT id, start_date FROM events WHERE project_id = $1 AND subproject_id IS NULL AND type <> 'time_off'",
        [project.id],
      );
      for (const ev of evs) {
        const containing = subs.find(
          (s) => s.start_date <= ev.start_date && ev.start_date <= s.end_date,
        );
        if (containing) {
          await pool.query("UPDATE events SET subproject_id = $1 WHERE id = $2", [
            containing.id,
            ev.id,
          ]);
          reparented++;
        }
      }
    }
  }

  console.log(
    `Data migration complete. projects converted: ${convertedProjects}, subprojects created: ${subCreated}, markers→milestone: ${markersConverted}, events re-parented: ${reparented}`,
  );
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
