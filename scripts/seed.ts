import { eq } from "drizzle-orm";
import { db, pool } from "@/lib/db";
import {
  eventAssignments,
  events,
  people,
  projects,
  subprojects,
} from "@/lib/db/schema";
import { deriveShades } from "@/lib/colors";
import { deriveInitials, type EventType } from "@/lib/types";

const PROJECT_NAME = "Agentic Frontend";
const PROJECT_COLOR = "#8b5cf6"; // violet
const PROJECT_ICON = "Bot";

const PEOPLE = ["Eman", "Leighton", "Vivek", "Spyke", "Alice", "Kevin", "Max"];

// Subprojects (dated phase bands), dark → light shade in date order.
const SUBPROJECTS = [
  { name: "Pre-work", startDate: "2026-06-18", endDate: "2026-06-19" },
  { name: "1st Week", startDate: "2026-06-22", endDate: "2026-06-26" },
  { name: "2nd Week", startDate: "2026-06-29", endDate: "2026-07-03" },
  { name: "3rd Week", startDate: "2026-07-06", endDate: "2026-07-10" },
  { name: "4th Week", startDate: "2026-07-13", endDate: "2026-07-17" },
  { name: "5th Week", startDate: "2026-07-20", endDate: "2026-07-24" },
];

type SeedEvent = {
  title: string;
  type: EventType;
  startDate: string;
  endDate: string;
  subproject?: string; // subproject name, or undefined for project-level
  notes?: string;
  owners?: string[];
};

const SEED_EVENTS: SeedEvent[] = [
  { title: "Docs Ready", type: "milestone", startDate: "2026-06-19", endDate: "2026-06-19", subproject: "Pre-work", notes: "Docs ready by 19/6." },
  { title: "Alignment — folders + standards", type: "meeting", startDate: "2026-06-22", endDate: "2026-06-22", subproject: "1st Week" },
  { title: "Grill-me Session #1", type: "meeting", startDate: "2026-06-23", endDate: "2026-06-23", subproject: "1st Week" },
  { title: "Chase Spyke on agent readiness", type: "reminder", startDate: "2026-06-23", endDate: "2026-06-23", subproject: "1st Week", owners: ["Spyke"] },
  { title: "Grill-me Session #2", type: "meeting", startDate: "2026-06-24", endDate: "2026-06-24", subproject: "1st Week" },
  { title: "Submit PRD", type: "deadline", startDate: "2026-06-26", endDate: "2026-06-26", subproject: "1st Week" },
  { title: "Vivek off", type: "time_off", startDate: "2026-06-24", endDate: "2026-06-29", owners: ["Vivek"] },
  { title: "Code Freeze", type: "milestone", startDate: "2026-07-03", endDate: "2026-07-03", subproject: "2nd Week", notes: "Freeze runs Fri 3rd → Mon 6th (restructure merge)." },
];

async function main() {
  console.log("Seeding…");

  // People — idempotent upsert by name.
  const peopleByName = new Map<string, string>();
  for (const name of PEOPLE) {
    const existing = await db.select().from(people).where(eq(people.name, name));
    if (existing.length > 0) {
      peopleByName.set(name, existing[0].id);
    } else {
      const [row] = await db
        .insert(people)
        .values({ name, initials: deriveInitials(name) })
        .returning();
      peopleByName.set(name, row.id);
    }
  }
  console.log(`People ready: ${PEOPLE.length}`);

  // Project — delete + recreate (cascades to its subprojects, events, assignments).
  const existing = await db
    .select()
    .from(projects)
    .where(eq(projects.name, PROJECT_NAME));
  for (const p of existing) {
    await db.delete(projects).where(eq(projects.id, p.id));
  }
  const [project] = await db
    .insert(projects)
    .values({ name: PROJECT_NAME, color: PROJECT_COLOR, icon: PROJECT_ICON })
    .returning();
  console.log(`Project created: ${project.name} (${project.id})`);

  // Subprojects with a derived dark → light shade ramp.
  const shades = deriveShades(PROJECT_COLOR, SUBPROJECTS.length);
  const subByName = new Map<string, string>();
  for (let i = 0; i < SUBPROJECTS.length; i++) {
    const sp = SUBPROJECTS[i];
    const [row] = await db
      .insert(subprojects)
      .values({
        projectId: project.id,
        name: sp.name,
        startDate: sp.startDate,
        endDate: sp.endDate,
        shade: shades[i],
        order: i,
      })
      .returning();
    subByName.set(sp.name, row.id);
  }
  console.log(`Subprojects created: ${SUBPROJECTS.length}`);

  for (const ev of SEED_EVENTS) {
    const [row] = await db
      .insert(events)
      .values({
        projectId: project.id,
        subprojectId: ev.subproject ? subByName.get(ev.subproject) ?? null : null,
        title: ev.title,
        type: ev.type,
        startDate: ev.startDate,
        endDate: ev.endDate,
        allDay: true,
        notes: ev.notes ?? "",
      })
      .returning();

    for (const ownerName of ev.owners ?? []) {
      const personId = peopleByName.get(ownerName);
      if (personId) {
        await db
          .insert(eventAssignments)
          .values({ eventId: row.id, personId, role: "owner" });
      }
    }
  }
  console.log(`Events created: ${SEED_EVENTS.length}`);
  console.log("Seed complete.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
