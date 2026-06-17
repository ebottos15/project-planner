import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createEvent,
  createPerson,
  createProject,
  deleteEvent,
  deletePerson,
  deleteProject,
  getEvent,
  listEvents,
  listProjects,
  updateEvent,
} from "@/lib/data";
import { pool } from "@/lib/db";
import type { Person, Project } from "@/lib/types";

const SEEDED_PROJECT = "Agentic Frontend";

/**
 * Each test creates a throwaway project + people, asserts against them, and
 * tears everything down in afterEach so the suite is re-runnable and never
 * mutates the seeded "Agentic Frontend" data. Deleting a project cascades to
 * its events + assignments; test people are deleted explicitly.
 */
describe("data layer (real DB)", () => {
  let project: Project;
  const createdPeople: Person[] = [];

  beforeEach(async () => {
    project = await createProject({
      name: `__test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      color: "#123456",
    });
  });

  afterEach(async () => {
    // Cascades to the project's events + assignments.
    if (project) await deleteProject(project.id);
    for (const p of createdPeople) await deletePerson(p.id);
    createdPeople.length = 0;
  });

  async function makePerson(name: string): Promise<Person> {
    const p = await createPerson({ name });
    createdPeople.push(p);
    return p;
  }

  it("creates an event and reads it back via listEvents/getEvent", async () => {
    const created = await createEvent({
      projectId: project.id,
      title: "Kickoff",
      type: "meeting",
      startDate: "2026-06-18",
      endDate: "2026-06-18",
      notes: "agenda",
    });

    expect(created.id).toBeTruthy();
    expect(created.title).toBe("Kickoff");
    expect(created.type).toBe("meeting");
    expect(created.startDate).toBe("2026-06-18");
    expect(created.endDate).toBe("2026-06-18");
    expect(created.notes).toBe("agenda");
    expect(created.allDay).toBe(true); // default
    expect(created.done).toBe(false); // default
    expect(created.assignments).toEqual([]);

    const fetched = await getEvent(created.id);
    expect(fetched).not.toBeNull();
    expect(fetched!.id).toBe(created.id);
    expect(fetched!.title).toBe("Kickoff");

    const all = await listEvents();
    expect(all.some((e) => e.id === created.id)).toBe(true);
  });

  it("updateEvent changes fields and persists them", async () => {
    const created = await createEvent({
      projectId: project.id,
      title: "Old title",
      type: "meeting",
      startDate: "2026-06-18",
      endDate: "2026-06-18",
      notes: "",
      done: false,
    });

    const updated = await updateEvent(created.id, {
      title: "New title",
      type: "deadline",
      startDate: "2026-06-20",
      endDate: "2026-06-21",
      notes: "updated notes",
      done: true,
    });

    expect(updated).not.toBeNull();
    expect(updated!.title).toBe("New title");
    expect(updated!.type).toBe("deadline");
    expect(updated!.startDate).toBe("2026-06-20");
    expect(updated!.endDate).toBe("2026-06-21");
    expect(updated!.notes).toBe("updated notes");
    expect(updated!.done).toBe(true);

    // Confirm persistence with a fresh read.
    const refetched = await getEvent(created.id);
    expect(refetched!.title).toBe("New title");
    expect(refetched!.done).toBe(true);
    expect(refetched!.startDate).toBe("2026-06-20");
  });

  it("deleteEvent removes the event (getEvent -> null)", async () => {
    const created = await createEvent({
      projectId: project.id,
      title: "Temp",
      type: "meeting",
      startDate: "2026-06-18",
      endDate: "2026-06-18",
    });
    expect(await getEvent(created.id)).not.toBeNull();

    await deleteEvent(created.id);
    expect(await getEvent(created.id)).toBeNull();
  });

  describe("assignments", () => {
    it("createEvent with ownerIds + attendeeIds returns assignments with roles and person objects", async () => {
      const owner = await makePerson("__owner_a");
      const attendee = await makePerson("__attendee_a");

      const created = await createEvent({
        projectId: project.id,
        title: "Assigned",
        type: "meeting",
        startDate: "2026-06-18",
        endDate: "2026-06-18",
        ownerIds: [owner.id],
        attendeeIds: [attendee.id],
      });

      expect(created.assignments.length).toBe(2);
      const ownerAssignment = created.assignments.find((a) => a.role === "owner");
      const attendeeAssignment = created.assignments.find((a) => a.role === "attendee");

      expect(ownerAssignment).toBeTruthy();
      expect(ownerAssignment!.personId).toBe(owner.id);
      expect(ownerAssignment!.person.name).toBe("__owner_a");

      expect(attendeeAssignment).toBeTruthy();
      expect(attendeeAssignment!.personId).toBe(attendee.id);
      expect(attendeeAssignment!.person.name).toBe("__attendee_a");
    });

    it("updateEvent with new ownerIds replaces the owner set", async () => {
      const owner1 = await makePerson("__owner_1");
      const owner2 = await makePerson("__owner_2");

      const created = await createEvent({
        projectId: project.id,
        title: "Replace owners",
        type: "meeting",
        startDate: "2026-06-18",
        endDate: "2026-06-18",
        ownerIds: [owner1.id],
      });
      expect(created.assignments.map((a) => a.personId)).toEqual([owner1.id]);

      const updated = await updateEvent(created.id, { ownerIds: [owner2.id] });
      const owners = updated!.assignments.filter((a) => a.role === "owner");
      expect(owners.length).toBe(1);
      expect(owners[0].personId).toBe(owner2.id);
    });

    it("updateEvent with ownerIds:[] clears owners", async () => {
      const owner = await makePerson("__owner_clear");
      const created = await createEvent({
        projectId: project.id,
        title: "Clear owners",
        type: "meeting",
        startDate: "2026-06-18",
        endDate: "2026-06-18",
        ownerIds: [owner.id],
      });
      expect(created.assignments.length).toBe(1);

      const updated = await updateEvent(created.id, { ownerIds: [] });
      expect(updated!.assignments.length).toBe(0);

      const refetched = await getEvent(created.id);
      expect(refetched!.assignments.length).toBe(0);
    });

    it("updateEvent with neither ownerIds nor attendeeIds leaves assignments intact", async () => {
      const owner = await makePerson("__owner_keep");
      const attendee = await makePerson("__attendee_keep");
      const created = await createEvent({
        projectId: project.id,
        title: "Keep assignments",
        type: "meeting",
        startDate: "2026-06-18",
        endDate: "2026-06-18",
        ownerIds: [owner.id],
        attendeeIds: [attendee.id],
      });
      expect(created.assignments.length).toBe(2);

      // Update only an unrelated field.
      const updated = await updateEvent(created.id, { title: "Keep assignments (edited)" });
      expect(updated!.title).toBe("Keep assignments (edited)");
      expect(updated!.assignments.length).toBe(2);
      expect(new Set(updated!.assignments.map((a) => a.personId))).toEqual(
        new Set([owner.id, attendee.id]),
      );
    });
  });

  it("listEvents({from,to}) returns only events overlapping the window", async () => {
    const inside = await createEvent({
      projectId: project.id,
      title: "Inside window",
      type: "meeting",
      startDate: "2026-06-18",
      endDate: "2026-06-19",
    });
    const outside = await createEvent({
      projectId: project.id,
      title: "Outside window",
      type: "meeting",
      startDate: "2026-08-01",
      endDate: "2026-08-02",
    });

    const result = await listEvents({ from: "2026-06-15", to: "2026-06-21" });
    const ids = result.map((e) => e.id);
    expect(ids).toContain(inside.id);
    expect(ids).not.toContain(outside.id);

    // An event partially overlapping the window edge is still returned
    // (overlap = start <= to AND end >= from).
    const straddle = await createEvent({
      projectId: project.id,
      title: "Straddles end",
      type: "phase",
      startDate: "2026-06-21",
      endDate: "2026-06-25",
    });
    const result2 = await listEvents({ from: "2026-06-15", to: "2026-06-21" });
    expect(result2.map((e) => e.id)).toContain(straddle.id);
  });

  it("seeded data sanity: Agentic Frontend project, >= 11 events, Vivek off time_off owned by Vivek", async () => {
    const projects = await listProjects();
    expect(projects.some((p) => p.name === SEEDED_PROJECT)).toBe(true);

    const all = await listEvents();
    expect(all.length).toBeGreaterThanOrEqual(11);

    const vivekOff = all.find((e) => e.title === "Vivek off");
    expect(vivekOff).toBeTruthy();
    expect(vivekOff!.type).toBe("time_off");
    const vivekOwner = vivekOff!.assignments.find(
      (a) => a.role === "owner" && a.person.name === "Vivek",
    );
    expect(vivekOwner).toBeTruthy();
  });
});

// Close the shared pg pool so vitest exits cleanly. Only in afterAll — after
// this runs, no later query can be made.
afterAll(async () => {
  await pool.end();
});
