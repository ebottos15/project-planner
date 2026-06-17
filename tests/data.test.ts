import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createEvent,
  createPerson,
  createProject,
  createSubproject,
  deleteEvent,
  deletePerson,
  deleteProject,
  deleteSubproject,
  getEvent,
  listEvents,
  listProjects,
  listSubprojects,
  updateEvent,
  updateProject,
  updateSubproject,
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

    it("setting one role does not wipe the other (owner + attendees coexist)", async () => {
      const owner = await makePerson("__owner_co");
      const a1 = await makePerson("__att_co_1");
      const a2 = await makePerson("__att_co_2");
      const created = await createEvent({
        projectId: project.id,
        title: "Coexist",
        type: "meeting",
        startDate: "2026-06-18",
        endDate: "2026-06-18",
        ownerIds: [owner.id],
        attendeeIds: [a1.id],
      });

      // Add a second attendee — owner must remain.
      let updated = await updateEvent(created.id, {
        attendeeIds: [a1.id, a2.id],
      });
      let owners = updated!.assignments.filter((x) => x.role === "owner");
      let attendees = updated!.assignments.filter((x) => x.role === "attendee");
      expect(owners.map((x) => x.personId)).toEqual([owner.id]);
      expect(new Set(attendees.map((x) => x.personId))).toEqual(
        new Set([a1.id, a2.id]),
      );

      // Change the owner — attendees must remain.
      const owner2 = await makePerson("__owner_co_2");
      updated = await updateEvent(created.id, { ownerIds: [owner2.id] });
      owners = updated!.assignments.filter((x) => x.role === "owner");
      attendees = updated!.assignments.filter((x) => x.role === "attendee");
      expect(owners.map((x) => x.personId)).toEqual([owner2.id]);
      expect(new Set(attendees.map((x) => x.personId))).toEqual(
        new Set([a1.id, a2.id]),
      );

      // Survives a refetch.
      const refetched = await getEvent(created.id);
      expect(refetched!.assignments.length).toBe(3);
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
      type: "time_off",
      startDate: "2026-06-21",
      endDate: "2026-06-25",
    });
    const result2 = await listEvents({ from: "2026-06-15", to: "2026-06-21" });
    expect(result2.map((e) => e.id)).toContain(straddle.id);
  });

  it("seeded data sanity: Agentic Frontend project, >= 8 events, Vivek off time_off owned by Vivek", async () => {
    const projects = await listProjects();
    expect(projects.some((p) => p.name === SEEDED_PROJECT)).toBe(true);

    const all = await listEvents();
    // v2 seed ships 8 events (phases became subprojects, not events).
    expect(all.length).toBeGreaterThanOrEqual(8);

    const vivekOff = all.find((e) => e.title === "Vivek off");
    expect(vivekOff).toBeTruthy();
    expect(vivekOff!.type).toBe("time_off");
    const vivekOwner = vivekOff!.assignments.find(
      (a) => a.role === "owner" && a.person.name === "Vivek",
    );
    expect(vivekOwner).toBeTruthy();
  });

  /* ----------------------------------------------------------- v2: subprojects */

  it("createSubproject under a test project shows up in listSubprojects with correct fields", async () => {
    const created = await createSubproject({
      projectId: project.id,
      name: "__sub_create",
      startDate: "2026-06-22",
      endDate: "2026-06-26",
      shade: "#abcdef",
      order: 3,
    });

    expect(created.id).toBeTruthy();
    expect(created.projectId).toBe(project.id);
    expect(created.name).toBe("__sub_create");
    expect(created.startDate).toBe("2026-06-22");
    expect(created.endDate).toBe("2026-06-26");
    expect(created.shade).toBe("#abcdef");
    expect(created.order).toBe(3);

    const all = await listSubprojects();
    const found = all.find((s) => s.id === created.id);
    expect(found).toBeTruthy();
    expect(found!.projectId).toBe(project.id);
    expect(found!.name).toBe("__sub_create");
    expect(found!.startDate).toBe("2026-06-22");
    expect(found!.endDate).toBe("2026-06-26");
    expect(found!.shade).toBe("#abcdef");
    expect(found!.order).toBe(3);
  });

  it("updateSubproject changes name/dates/shade and persists", async () => {
    const created = await createSubproject({
      projectId: project.id,
      name: "__sub_old",
      startDate: "2026-06-22",
      endDate: "2026-06-26",
      shade: "#111111",
    });

    const updated = await updateSubproject(created.id, {
      name: "__sub_new",
      startDate: "2026-07-01",
      endDate: "2026-07-05",
      shade: "#222222",
    });
    expect(updated).not.toBeNull();
    expect(updated!.name).toBe("__sub_new");
    expect(updated!.startDate).toBe("2026-07-01");
    expect(updated!.endDate).toBe("2026-07-05");
    expect(updated!.shade).toBe("#222222");

    // Confirm persistence with a fresh read.
    const refetched = (await listSubprojects()).find((s) => s.id === created.id);
    expect(refetched).toBeTruthy();
    expect(refetched!.name).toBe("__sub_new");
    expect(refetched!.startDate).toBe("2026-07-01");
    expect(refetched!.endDate).toBe("2026-07-05");
    expect(refetched!.shade).toBe("#222222");
  });

  it("createEvent with subprojectId set, and updateEvent can change it and clear it to null", async () => {
    const subA = await createSubproject({
      projectId: project.id,
      name: "__sub_a",
      startDate: "2026-06-22",
      endDate: "2026-06-26",
    });
    const subB = await createSubproject({
      projectId: project.id,
      name: "__sub_b",
      startDate: "2026-06-27",
      endDate: "2026-06-30",
    });

    const created = await createEvent({
      projectId: project.id,
      subprojectId: subA.id,
      title: "Linked event",
      type: "meeting",
      startDate: "2026-06-23",
      endDate: "2026-06-23",
    });
    expect(created.subprojectId).toBe(subA.id);

    const moved = await updateEvent(created.id, { subprojectId: subB.id });
    expect(moved!.subprojectId).toBe(subB.id);

    const cleared = await updateEvent(created.id, { subprojectId: null });
    expect(cleared!.subprojectId).toBeNull();

    const refetched = await getEvent(created.id);
    expect(refetched!.subprojectId).toBeNull();
  });

  it("deleteSubproject leaves linked events intact with subprojectId set to null", async () => {
    const sub = await createSubproject({
      projectId: project.id,
      name: "__sub_del",
      startDate: "2026-06-22",
      endDate: "2026-06-26",
    });
    const ev = await createEvent({
      projectId: project.id,
      subprojectId: sub.id,
      title: "Survives subproject deletion",
      type: "meeting",
      startDate: "2026-06-23",
      endDate: "2026-06-23",
    });
    expect(ev.subprojectId).toBe(sub.id);

    await deleteSubproject(sub.id);

    // Subproject is gone.
    expect((await listSubprojects()).some((s) => s.id === sub.id)).toBe(false);

    // Event still exists, but its subprojectId is now null (NOT cascade-deleted).
    const refetched = await getEvent(ev.id);
    expect(refetched).not.toBeNull();
    expect(refetched!.subprojectId).toBeNull();
  });

  it("deleting the parent project cascades to its subprojects", async () => {
    const parent = await createProject({
      name: `__test_cascade_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      color: "#654321",
    });
    const sub = await createSubproject({
      projectId: parent.id,
      name: "__sub_cascade",
      startDate: "2026-06-22",
      endDate: "2026-06-26",
    });
    expect((await listSubprojects()).some((s) => s.id === sub.id)).toBe(true);

    await deleteProject(parent.id);

    expect((await listSubprojects()).some((s) => s.id === sub.id)).toBe(false);
  });

  /* -------------------------------------------------------- v2: project icon */

  it("createProject with icon persists and round-trips; updateProject changes icon + color", async () => {
    const withIcon = await createProject({
      name: `__test_icon_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      color: "#abcdef",
      icon: "Rocket",
    });
    try {
      expect(withIcon.icon).toBe("Rocket");
      expect(withIcon.color).toBe("#abcdef");

      const roundTrip = (await listProjects()).find((p) => p.id === withIcon.id);
      expect(roundTrip).toBeTruthy();
      expect(roundTrip!.icon).toBe("Rocket");

      const updated = await updateProject(withIcon.id, {
        icon: "Sparkles",
        color: "#fedcba",
      });
      expect(updated!.icon).toBe("Sparkles");
      expect(updated!.color).toBe("#fedcba");

      const reread = (await listProjects()).find((p) => p.id === withIcon.id);
      expect(reread!.icon).toBe("Sparkles");
      expect(reread!.color).toBe("#fedcba");
    } finally {
      await deleteProject(withIcon.id);
    }
  });

  /* ----------------------------------------------------------- v2: seeded data */

  it("seeded v2 data: Agentic Frontend has icon Bot, 6 named subprojects, milestone + time_off, no phase", async () => {
    const projects = await listProjects();
    const agentic = projects.find((p) => p.name === SEEDED_PROJECT);
    expect(agentic).toBeTruthy();
    expect(agentic!.icon).toBe("Bot");

    const subs = (await listSubprojects()).filter((s) => s.projectId === agentic!.id);
    expect(subs.length).toBe(6);
    const subNames = subs.map((s) => s.name);
    expect(subNames).toContain("Pre-work");
    expect(subNames).toContain("1st Week");
    expect(subNames).toContain("5th Week");

    const all = await listEvents();
    const codeFreeze = all.find((e) => e.title === "Code Freeze");
    expect(codeFreeze).toBeTruthy();
    expect(codeFreeze!.type).toBe("milestone");

    const vivekOff = all.find((e) => e.title === "Vivek off");
    expect(vivekOff).toBeTruthy();
    expect(vivekOff!.type).toBe("time_off");

    // No event should carry the retired "phase" type.
    expect(all.some((e) => (e.type as string) === "phase")).toBe(false);
  });
});

// Close the shared pg pool so vitest exits cleanly. Only in afterAll — after
// this runs, no later query can be made.
afterAll(async () => {
  await pool.end();
});
