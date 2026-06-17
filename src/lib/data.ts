import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  eventAssignments,
  events,
  people,
  projects,
  subprojects,
} from "@/lib/db/schema";
import {
  type AssignedPerson,
  type CalendarEvent,
  type CreateEventInput,
  type CreatePersonInput,
  type CreateProjectInput,
  type CreateSubprojectInput,
  type EventWithAssignments,
  type Person,
  type Project,
  type Subproject,
  type UpdateEventInput,
  type UpdatePersonInput,
  type UpdateProjectInput,
  type UpdateSubprojectInput,
  deriveInitials,
} from "@/lib/types";

/* ------------------------------------------------------------------ mappers */

function toProject(row: typeof projects.$inferSelect): Project {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    archived: row.archived,
    createdAt: row.createdAt.toISOString(),
  };
}

function toSubproject(row: typeof subprojects.$inferSelect): Subproject {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    startDate: row.startDate,
    endDate: row.endDate,
    shade: row.shade,
    order: row.order,
    createdAt: row.createdAt.toISOString(),
  };
}

function toPerson(row: typeof people.$inferSelect): Person {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    initials: row.initials,
    createdAt: row.createdAt.toISOString(),
  };
}

function toEvent(row: typeof events.$inferSelect): CalendarEvent {
  return {
    id: row.id,
    projectId: row.projectId,
    subprojectId: row.subprojectId,
    title: row.title,
    type: row.type,
    startDate: row.startDate,
    endDate: row.endDate,
    allDay: row.allDay,
    notes: row.notes,
    done: row.done,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/* ----------------------------------------------------------------- projects */

export async function listProjects(): Promise<Project[]> {
  const rows = await db.select().from(projects).orderBy(asc(projects.createdAt));
  return rows.map(toProject);
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const [row] = await db
    .insert(projects)
    .values({ name: input.name, color: input.color, icon: input.icon ?? null })
    .returning();
  return toProject(row);
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput,
): Promise<Project | null> {
  const [row] = await db
    .update(projects)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.archived !== undefined ? { archived: input.archived } : {}),
    })
    .where(eq(projects.id, id))
    .returning();
  return row ? toProject(row) : null;
}

export async function deleteProject(id: string): Promise<void> {
  await db.delete(projects).where(eq(projects.id, id));
}

/* -------------------------------------------------------------- subprojects */

export async function listSubprojects(): Promise<Subproject[]> {
  const rows = await db
    .select()
    .from(subprojects)
    .orderBy(asc(subprojects.startDate));
  return rows.map(toSubproject);
}

export async function createSubproject(
  input: CreateSubprojectInput,
): Promise<Subproject> {
  const [row] = await db
    .insert(subprojects)
    .values({
      projectId: input.projectId,
      name: input.name,
      startDate: input.startDate,
      endDate: input.endDate,
      shade: input.shade ?? null,
      order: input.order ?? 0,
    })
    .returning();
  return toSubproject(row);
}

export async function updateSubproject(
  id: string,
  input: UpdateSubprojectInput,
): Promise<Subproject | null> {
  const [row] = await db
    .update(subprojects)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.shade !== undefined ? { shade: input.shade } : {}),
      ...(input.order !== undefined ? { order: input.order } : {}),
    })
    .where(eq(subprojects.id, id))
    .returning();
  return row ? toSubproject(row) : null;
}

export async function deleteSubproject(id: string): Promise<void> {
  await db.delete(subprojects).where(eq(subprojects.id, id));
}

/* ------------------------------------------------------------------- people */

export async function listPeople(): Promise<Person[]> {
  const rows = await db.select().from(people).orderBy(asc(people.name));
  return rows.map(toPerson);
}

export async function createPerson(input: CreatePersonInput): Promise<Person> {
  const initials = input.initials ?? deriveInitials(input.name);
  const [row] = await db
    .insert(people)
    .values({ name: input.name, role: input.role ?? null, initials })
    .returning();
  return toPerson(row);
}

export async function updatePerson(
  id: string,
  input: UpdatePersonInput,
): Promise<Person | null> {
  const [row] = await db
    .update(people)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.initials !== undefined ? { initials: input.initials } : {}),
    })
    .where(eq(people.id, id))
    .returning();
  return row ? toPerson(row) : null;
}

export async function deletePerson(id: string): Promise<void> {
  await db.delete(people).where(eq(people.id, id));
}

/* ------------------------------------------------------------------- events */

async function loadAssignmentsFor(
  eventIds: string[],
): Promise<Map<string, AssignedPerson[]>> {
  const map = new Map<string, AssignedPerson[]>();
  if (eventIds.length === 0) return map;

  const rows = await db
    .select({
      assignmentId: eventAssignments.id,
      eventId: eventAssignments.eventId,
      role: eventAssignments.role,
      person: people,
    })
    .from(eventAssignments)
    .innerJoin(people, eq(eventAssignments.personId, people.id))
    .where(inArray(eventAssignments.eventId, eventIds));

  for (const r of rows) {
    const list = map.get(r.eventId) ?? [];
    list.push({
      assignmentId: r.assignmentId,
      personId: r.person.id,
      role: r.role,
      person: toPerson(r.person),
    });
    map.set(r.eventId, list);
  }
  return map;
}

/**
 * List events, optionally constrained to those overlapping [from, to]
 * (inclusive). An event overlaps the window when start <= to AND end >= from.
 */
export async function listEvents(range?: {
  from: string;
  to: string;
}): Promise<EventWithAssignments[]> {
  const rows = range
    ? await db
        .select()
        .from(events)
        .where(and(lte(events.startDate, range.to), gte(events.endDate, range.from)))
        .orderBy(asc(events.startDate))
    : await db.select().from(events).orderBy(asc(events.startDate));

  const assignments = await loadAssignmentsFor(rows.map((r) => r.id));
  return rows.map((r) => ({
    ...toEvent(r),
    assignments: assignments.get(r.id) ?? [],
  }));
}

export async function getEvent(id: string): Promise<EventWithAssignments | null> {
  const [row] = await db.select().from(events).where(eq(events.id, id));
  if (!row) return null;
  const assignments = await loadAssignmentsFor([id]);
  return { ...toEvent(row), assignments: assignments.get(id) ?? [] };
}

/**
 * Replace assignments for the role(s) explicitly provided, leaving the other
 * role untouched. (Passing only `ownerIds` must NOT wipe existing attendees,
 * and vice versa.) Pass an empty array to clear a role; omit it to leave it.
 */
async function replaceAssignments(
  eventId: string,
  ownerIds: string[] | undefined,
  attendeeIds: string[] | undefined,
): Promise<void> {
  if (ownerIds !== undefined) {
    await db
      .delete(eventAssignments)
      .where(
        and(
          eq(eventAssignments.eventId, eventId),
          eq(eventAssignments.role, "owner"),
        ),
      );
    if (ownerIds.length > 0) {
      await db.insert(eventAssignments).values(
        ownerIds.map((personId) => ({
          eventId,
          personId,
          role: "owner" as const,
        })),
      );
    }
  }

  if (attendeeIds !== undefined) {
    await db
      .delete(eventAssignments)
      .where(
        and(
          eq(eventAssignments.eventId, eventId),
          eq(eventAssignments.role, "attendee"),
        ),
      );
    if (attendeeIds.length > 0) {
      await db.insert(eventAssignments).values(
        attendeeIds.map((personId) => ({
          eventId,
          personId,
          role: "attendee" as const,
        })),
      );
    }
  }
}

export async function createEvent(
  input: CreateEventInput,
): Promise<EventWithAssignments> {
  const [row] = await db
    .insert(events)
    .values({
      projectId: input.projectId,
      subprojectId: input.subprojectId ?? null,
      title: input.title,
      type: input.type,
      startDate: input.startDate,
      endDate: input.endDate,
      allDay: input.allDay ?? true,
      notes: input.notes ?? "",
      done: input.done ?? false,
    })
    .returning();

  await replaceAssignments(row.id, input.ownerIds, input.attendeeIds);
  const created = await getEvent(row.id);
  return created!;
}

export async function updateEvent(
  id: string,
  input: UpdateEventInput,
): Promise<EventWithAssignments | null> {
  const fields: Partial<typeof events.$inferInsert> = { updatedAt: new Date() };
  if (input.title !== undefined) fields.title = input.title;
  if (input.projectId !== undefined) fields.projectId = input.projectId;
  if (input.subprojectId !== undefined) fields.subprojectId = input.subprojectId;
  if (input.type !== undefined) fields.type = input.type;
  if (input.startDate !== undefined) fields.startDate = input.startDate;
  if (input.endDate !== undefined) fields.endDate = input.endDate;
  if (input.allDay !== undefined) fields.allDay = input.allDay;
  if (input.notes !== undefined) fields.notes = input.notes;
  if (input.done !== undefined) fields.done = input.done;

  const [row] = await db
    .update(events)
    .set(fields)
    .where(eq(events.id, id))
    .returning();
  if (!row) return null;

  await replaceAssignments(id, input.ownerIds, input.attendeeIds);
  return getEvent(id);
}

export async function deleteEvent(id: string): Promise<void> {
  await db.delete(events).where(eq(events.id, id));
}
