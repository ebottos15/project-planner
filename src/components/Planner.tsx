"use client";

import { useMemo, useRef, useState } from "react";
import {
  createEventAction,
  createPersonAction,
  createProjectAction,
  deleteEventAction,
  deletePersonAction,
  updateEventAction,
} from "@/app/actions";
import {
  addDays,
  endOfMonth,
  MONTH_LABEL,
  parseYmd,
  rangeLabel,
  shortDate,
  startOfMonth,
  startOfWeek,
  todayYmd,
} from "@/lib/date";
import { weekWindow } from "@/lib/layout";
import type {
  CalendarView,
  EventWithAssignments,
  Person,
  Project,
  UpdateEventInput,
} from "@/lib/types";
import { tempId, isTemp } from "@/lib/ui";
import { ToastProvider, useToast } from "./Toast";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { TimelineGrid } from "./TimelineGrid";
import { MonthGrid } from "./MonthGrid";
import { EventPanel } from "./EventPanel";
import { PeopleManager } from "./PeopleManager";

interface Props {
  initialProjects: Project[];
  initialPeople: Person[];
  initialEvents: EventWithAssignments[];
}

export function Planner(props: Props) {
  return (
    <ToastProvider>
      <PlannerInner {...props} />
    </ToastProvider>
  );
}

function PlannerInner({
  initialProjects,
  initialPeople,
  initialEvents,
}: Props) {
  const { toast } = useToast();

  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [people, setPeople] = useState<Person[]>(initialPeople);
  const [events, setEvents] = useState<EventWithAssignments[]>(initialEvents);

  const [view, setView] = useState<CalendarView>("week");
  const [anchor, setAnchor] = useState<string>(todayYmd());
  const [showDone, setShowDone] = useState(true);
  const [hiddenProjects, setHiddenProjects] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [peopleOpen, setPeopleOpen] = useState(false);

  // Patches made to an event that is still being created (temp id) are buffered
  // here and replayed against the real id once the create call resolves, so no
  // edit is ever lost to the create round-trip.
  const pendingTempPatches = useRef<Map<string, UpdateEventInput>>(new Map());
  // Maps a resolved temp id to its real id, so a debounced edit that fires after
  // the create round-trip still lands on the persisted row instead of a dead id.
  const tempToReal = useRef<Map<string, string>>(new Map());

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  // ----- visible window
  const window = useMemo(() => {
    if (view === "day") return { from: anchor, to: anchor };
    if (view === "week") return weekWindow(startOfWeek(anchor));
    return { from: startOfMonth(anchor), to: endOfMonth(anchor) };
  }, [view, anchor]);

  const label = useMemo(() => {
    if (view === "day") return shortDate(anchor, true);
    if (view === "week") return rangeLabel(window.from, window.to);
    const d = parseYmd(anchor);
    return `${MONTH_LABEL[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }, [view, anchor, window]);

  // ----- filtering
  const visibleEvents = useMemo(
    () =>
      events.filter((e) => {
        if (hiddenProjects.has(e.projectId)) return false;
        if (!showDone && e.done) return false;
        return true;
      }),
    [events, hiddenProjects, showDone],
  );

  const openEvent = openId
    ? events.find((e) => e.id === openId) ?? null
    : null;

  // ----- navigation
  const step = (dir: 1 | -1) => {
    if (view === "day") setAnchor((a) => addDays(a, dir));
    else if (view === "week") setAnchor((a) => addDays(a, dir * 7));
    else {
      const d = parseYmd(anchor);
      const m = new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + dir, 1),
      );
      const y = m.getUTCFullYear();
      const mm = String(m.getUTCMonth() + 1).padStart(2, "0");
      setAnchor(`${y}-${mm}-01`);
    }
  };

  // Default date for a newly created event: today if it falls within the
  // period currently in view, otherwise the start of that period — so the new
  // event is always visible in the view you created it from.
  const createDateForView = () => {
    const today = todayYmd();
    if (today >= window.from && today <= window.to) return today;
    return window.from;
  };

  // ============================================================ mutations

  const patchEvent = async (rawId: string, patch: UpdateEventInput) => {
    // Redirect a late edit aimed at an already-resolved temp id to the real row.
    const id = tempToReal.current.get(rawId) ?? rawId;
    const prev = events;
    // Always reflect the edit optimistically.
    setEvents((cur) =>
      cur.map((e) => (e.id === id ? applyPatch(e, patch, people) : e)),
    );
    // The row hasn't been persisted yet — buffer and replay on create-resolve.
    if (isTemp(id)) {
      const existing = pendingTempPatches.current.get(id) ?? {};
      pendingTempPatches.current.set(id, { ...existing, ...patch });
      return;
    }
    try {
      const updated = await updateEventAction(id, patch);
      if (!updated) throw new Error("not found");
      setEvents((cur) => cur.map((e) => (e.id === id ? updated : e)));
    } catch {
      setEvents(prev);
      toast("Couldn't save — reverted");
    }
  };

  const createEvent = async (ymd: string) => {
    const proj = projects.find((p) => !p.archived) ?? projects[0];
    if (!proj) {
      toast("Create a project first");
      return;
    }
    const tid = tempId();
    const optimistic: EventWithAssignments = {
      id: tid,
      projectId: proj.id,
      title: "Untitled",
      type: "meeting",
      startDate: ymd,
      endDate: ymd,
      allDay: true,
      notes: "",
      done: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      assignments: [],
    };
    setEvents((cur) => [...cur, optimistic]);
    setOpenId(tid);
    try {
      const created = await createEventAction({
        projectId: proj.id,
        title: "Untitled",
        type: "meeting",
        startDate: ymd,
        endDate: ymd,
      });
      // Record the mapping so late edits to the temp id reach the real row.
      tempToReal.current.set(tid, created.id);
      // Replay any edits made while the row was still a temp.
      const buffered = pendingTempPatches.current.get(tid);
      pendingTempPatches.current.delete(tid);
      const merged =
        buffered && Object.keys(buffered).length
          ? applyPatch(created, buffered, people)
          : created;
      setEvents((cur) => cur.map((e) => (e.id === tid ? merged : e)));
      setOpenId((cur) => (cur === tid ? created.id : cur));
      if (buffered && Object.keys(buffered).length) {
        try {
          const updated = await updateEventAction(created.id, buffered);
          if (updated)
            setEvents((cur) => cur.map((e) => (e.id === created.id ? updated : e)));
        } catch {
          toast("Couldn't save — reverted");
        }
      }
    } catch {
      setEvents((cur) => cur.filter((e) => e.id !== tid));
      setOpenId((cur) => (cur === tid ? null : cur));
      toast("Couldn't create event — reverted");
    }
  };

  const removeEvent = async (id: string) => {
    const prev = events;
    setEvents((cur) => cur.filter((e) => e.id !== id));
    setOpenId((cur) => (cur === id ? null : cur));
    if (isTemp(id)) return;
    try {
      await deleteEventAction(id);
    } catch {
      setEvents(prev);
      toast("Couldn't delete — reverted");
    }
  };

  const createProject = async (name: string, color: string) => {
    const tid = tempId();
    const optimistic: Project = {
      id: tid,
      name,
      color,
      archived: false,
      createdAt: new Date().toISOString(),
    };
    setProjects((cur) => [...cur, optimistic]);
    try {
      const created = await createProjectAction({ name, color });
      setProjects((cur) => cur.map((p) => (p.id === tid ? created : p)));
    } catch {
      setProjects((cur) => cur.filter((p) => p.id !== tid));
      toast("Couldn't create project — reverted");
    }
  };

  const addPerson = async (name: string) => {
    const tid = tempId();
    const optimistic: Person = {
      id: tid,
      name,
      role: null,
      initials: null,
      createdAt: new Date().toISOString(),
    };
    setPeople((cur) => [...cur, optimistic]);
    try {
      const created = await createPersonAction({ name });
      setPeople((cur) =>
        [...cur.map((p) => (p.id === tid ? created : p))].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
    } catch {
      setPeople((cur) => cur.filter((p) => p.id !== tid));
      toast("Couldn't add person — reverted");
    }
  };

  const removePerson = async (id: string) => {
    const prev = people;
    const prevEvents = events;
    setPeople((cur) => cur.filter((p) => p.id !== id));
    // also drop their assignments locally
    setEvents((cur) =>
      cur.map((e) => ({
        ...e,
        assignments: e.assignments.filter((a) => a.personId !== id),
      })),
    );
    if (isTemp(id)) return;
    try {
      await deletePersonAction(id);
    } catch {
      setPeople(prev);
      setEvents(prevEvents);
      toast("Couldn't remove person — reverted");
    }
  };

  const toggleProject = (id: string) => {
    setHiddenProjects((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="app">
      <Sidebar
        projects={projects}
        people={people}
        hiddenProjectIds={hiddenProjects}
        onToggleProject={toggleProject}
        onCreateProject={createProject}
        onOpenPeople={() => setPeopleOpen(true)}
      />

      <div className="main">
        <Header
          view={view}
          rangeLabel={label}
          showDone={showDone}
          onView={setView}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          onToday={() => setAnchor(todayYmd())}
          onToggleDone={() => setShowDone((v) => !v)}
          onCreate={() => createEvent(createDateForView())}
        />

        <div className="timeline-wrap">
          {view === "month" ? (
            <MonthGrid
              monthAnchor={anchor}
              events={visibleEvents}
              projectMap={projectMap}
              onOpen={setOpenId}
              onCreateAt={createEvent}
            />
          ) : (
            <TimelineGrid
              windowStart={window.from}
              windowEnd={window.to}
              events={visibleEvents}
              projectMap={projectMap}
              onOpen={setOpenId}
              onPatch={patchEvent}
              onCreateAt={createEvent}
            />
          )}
        </div>
      </div>

      {openEvent && (
        <EventPanel
          event={openEvent}
          projects={projects}
          people={people}
          onPatch={patchEvent}
          onDelete={removeEvent}
          onClose={() => setOpenId(null)}
        />
      )}

      {peopleOpen && (
        <PeopleManager
          people={people}
          onAdd={addPerson}
          onDelete={removePerson}
          onClose={() => setPeopleOpen(false)}
        />
      )}
    </div>
  );
}

/** Apply an optimistic patch to an event, resolving assignment ids locally. */
function applyPatch(
  e: EventWithAssignments,
  patch: UpdateEventInput,
  people: Person[],
): EventWithAssignments {
  const next: EventWithAssignments = { ...e };
  if (patch.title !== undefined) next.title = patch.title;
  if (patch.projectId !== undefined) next.projectId = patch.projectId;
  if (patch.type !== undefined) next.type = patch.type;
  if (patch.startDate !== undefined) next.startDate = patch.startDate;
  if (patch.endDate !== undefined) next.endDate = patch.endDate;
  if (patch.allDay !== undefined) next.allDay = patch.allDay;
  if (patch.notes !== undefined) next.notes = patch.notes;
  if (patch.done !== undefined) next.done = patch.done;

  if (patch.ownerIds !== undefined || patch.attendeeIds !== undefined) {
    const owners =
      patch.ownerIds !== undefined
        ? patch.ownerIds
        : e.assignments.filter((a) => a.role === "owner").map((a) => a.personId);
    const attendees =
      patch.attendeeIds !== undefined
        ? patch.attendeeIds
        : e.assignments
            .filter((a) => a.role === "attendee")
            .map((a) => a.personId);
    const byId = new Map(people.map((p) => [p.id, p]));
    const mk = (personId: string, role: "owner" | "attendee") => {
      const person = byId.get(personId);
      if (!person) return null;
      return {
        assignmentId: `tmp-${role}-${personId}`,
        personId,
        role,
        person,
      };
    };
    next.assignments = [
      ...owners.map((id) => mk(id, "owner")),
      ...attendees.map((id) => mk(id, "attendee")),
    ].filter(Boolean) as EventWithAssignments["assignments"];
  }
  return next;
}
