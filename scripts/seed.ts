import { config } from "dotenv";
config({ path: ".env.local" });

import { eq } from "drizzle-orm";
import { db, pool } from "@/lib/db";
import { eventAssignments, events, people, projects } from "@/lib/db/schema";
import { deriveInitials, type EventType } from "@/lib/types";

const PROJECT_NAME = "Agentic Frontend";
const PROJECT_COLOR = "#8b5cf6"; // violet

const PEOPLE = ["Eman", "Leighton", "Vivek", "Spyke", "Alice", "Kevin", "Max"];

type SeedEvent = {
  title: string;
  type: EventType;
  startDate: string;
  endDate: string;
  notes?: string;
  owners?: string[];
};

const SEED_EVENTS: SeedEvent[] = [
  { title: "Pre-work", type: "phase", startDate: "2026-06-18", endDate: "2026-06-19", notes: "Docs ready by 19/6." },
  { title: "1st Week", type: "phase", startDate: "2026-06-22", endDate: "2026-06-26" },
  { title: "Alignment — folders + standards", type: "meeting", startDate: "2026-06-22", endDate: "2026-06-22" },
  { title: "Grill-me Session #1", type: "meeting", startDate: "2026-06-23", endDate: "2026-06-23" },
  { title: "Grill-me Session #2", type: "meeting", startDate: "2026-06-24", endDate: "2026-06-24" },
  { title: "Vivek off", type: "time_off", startDate: "2026-06-24", endDate: "2026-06-29", owners: ["Vivek"] },
  { title: "2nd Week", type: "phase", startDate: "2026-06-29", endDate: "2026-07-03" },
  { title: "Code Freeze", type: "phase", startDate: "2026-07-03", endDate: "2026-07-06", notes: "Freeze runs Fri 3rd → Mon 6th (restructure merge)." },
  { title: "3rd Week", type: "phase", startDate: "2026-07-06", endDate: "2026-07-10" },
  { title: "4th Week", type: "phase", startDate: "2026-07-13", endDate: "2026-07-17" },
  { title: "5th Week", type: "phase", startDate: "2026-07-20", endDate: "2026-07-24" },
];

async function main() {
  console.log("Seeding…");

  // People: idempotent upsert by name.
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

  // Project: idempotent — delete existing "Agentic Frontend" (cascade clears its
  // events + assignments) and recreate so re-running yields a clean seed.
  const existingProjects = await db
    .select()
    .from(projects)
    .where(eq(projects.name, PROJECT_NAME));
  for (const p of existingProjects) {
    await db.delete(projects).where(eq(projects.id, p.id));
  }
  const [project] = await db
    .insert(projects)
    .values({ name: PROJECT_NAME, color: PROJECT_COLOR })
    .returning();
  console.log(`Project created: ${project.name} (${project.id})`);

  for (const ev of SEED_EVENTS) {
    const [row] = await db
      .insert(events)
      .values({
        projectId: project.id,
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
