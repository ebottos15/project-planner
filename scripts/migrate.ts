import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/**
 * Applies the Drizzle baseline migration, then the v2 "hierarchy" changes
 * (subprojects, project icon, event subprojectId, two new enum values) as
 * idempotent statements. Safe to run repeatedly and on a fresh database.
 *
 * The enum ALTER TYPE ... ADD VALUE statements are run on their own (outside
 * any transaction) because Postgres forbids adding enum values inside a
 * transaction block.
 */
async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL not set");
  const needsSsl = /neon\.tech|vercel|sslmode=require|amazonaws/.test(connectionString);
  const pool = new Pool({
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
  const db = drizzle(pool);

  console.log("Running baseline migrations…");
  await migrate(db, { migrationsFolder: "./drizzle" });

  console.log("Applying v2 (hierarchy) changes…");

  // New event types. ADD VALUE cannot run in a transaction; pool.query
  // auto-commits each statement, so these are safe and idempotent.
  await pool.query("ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'milestone'");
  await pool.query("ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'reminder'");

  // Project identity icon.
  await pool.query("ALTER TABLE projects ADD COLUMN IF NOT EXISTS icon text");

  // Subprojects (dated phase bands).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS subprojects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name text NOT NULL,
      start_date date NOT NULL,
      end_date date NOT NULL,
      shade text,
      sort_order integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query(
    "CREATE INDEX IF NOT EXISTS subprojects_project_idx ON subprojects(project_id)",
  );

  // Optional event → subproject link.
  await pool.query(
    "ALTER TABLE events ADD COLUMN IF NOT EXISTS subproject_id uuid REFERENCES subprojects(id) ON DELETE SET NULL",
  );
  await pool.query(
    "CREATE INDEX IF NOT EXISTS events_subproject_idx ON events(subproject_id)",
  );

  console.log("Migrations complete.");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
