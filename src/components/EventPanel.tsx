"use client";

import { useEffect, useRef, useState } from "react";
import { EVENT_TYPES } from "@/lib/types";
import type {
  EventType,
  EventWithAssignments,
  Person,
  Project,
  Subproject,
  UpdateEventInput,
} from "@/lib/types";
import { SINGLE_DAY_TYPES, TYPE_LABEL, isTemp, personInitials } from "@/lib/ui";
import { DatePicker } from "./DatePicker";

interface Props {
  event: EventWithAssignments;
  projects: Project[];
  subprojects: Subproject[];
  people: Person[];
  onPatch: (id: string, patch: UpdateEventInput) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function EventPanel({
  event,
  projects,
  subprojects,
  people,
  onPatch,
  onDelete,
  onClose,
}: Props) {
  // Local mirrors for text fields (debounced); selects/toggles fire immediately.
  const [title, setTitle] = useState(event.title);
  const [notes, setNotes] = useState(event.notes);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Local selection mirrors so rapid clicks accumulate correctly (the event
  // prop lags a render behind). One owner max; any number of attendees.
  const [ownerSel, setOwnerSel] = useState<string[]>(() =>
    event.assignments.filter((a) => a.role === "owner").map((a) => a.personId),
  );
  const [attendeeSel, setAttendeeSel] = useState<string[]>(() =>
    event.assignments
      .filter((a) => a.role === "attendee")
      .map((a) => a.personId),
  );
  const textTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Accumulate pending text edits so debouncing one field (e.g. title) never
  // discards a not-yet-flushed edit to another (e.g. notes).
  const pendingText = useRef<UpdateEventInput>({});
  const onPatchRef = useRef(onPatch);
  onPatchRef.current = onPatch;
  const temp = isTemp(event.id);

  // Re-sync local mirrors when a different event is opened.
  const eventId = event.id;

  const flushText = (id: string) => {
    if (textTimer.current) {
      clearTimeout(textTimer.current);
      textTimer.current = null;
    }
    const patch = pendingText.current;
    pendingText.current = {};
    if (Object.keys(patch).length > 0) onPatchRef.current(id, patch);
  };

  useEffect(() => {
    setTitle(event.title);
    setNotes(event.notes);
    setConfirmDelete(false);
    setOwnerSel(
      event.assignments.filter((a) => a.role === "owner").map((a) => a.personId),
    );
    setAttendeeSel(
      event.assignments
        .filter((a) => a.role === "attendee")
        .map((a) => a.personId),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  // Flush any pending text edit when switching events or closing the panel,
  // targeting the id that was open while the edit was made.
  useEffect(() => {
    return () => flushText(eventId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const activeProjects = projects.filter(
    (p) => !p.archived || p.id === event.projectId,
  );
  const projectSubprojects = subprojects
    .filter((s) => s.projectId === event.projectId)
    .sort((a, b) => a.order - b.order);

  const changeProject = (projectId: string) => {
    const patch: UpdateEventInput = { projectId };
    // If the current subproject doesn't belong to the new project, clear it.
    if (event.subprojectId) {
      const sp = subprojects.find((s) => s.id === event.subprojectId);
      if (!sp || sp.projectId !== projectId) patch.subprojectId = null;
    }
    onPatch(eventId, patch);
  };

  const debouncedText = (patch: UpdateEventInput) => {
    pendingText.current = { ...pendingText.current, ...patch };
    if (textTimer.current) clearTimeout(textTimer.current);
    textTimer.current = setTimeout(() => flushText(eventId), 400);
  };

  const changeType = (type: EventType) => {
    const patch: UpdateEventInput = { type };
    // For single-day types, collapse end to start.
    if (SINGLE_DAY_TYPES.includes(type)) patch.endDate = event.startDate;
    onPatch(eventId, patch);
  };

  const changeStart = (start: string) => {
    if (!start) return;
    const patch: UpdateEventInput = { startDate: start };
    // Keep end >= start; for single-day types lock end to start.
    if (SINGLE_DAY_TYPES.includes(event.type) || event.endDate < start) {
      patch.endDate = start;
    }
    onPatch(eventId, patch);
  };

  const changeEnd = (end: string) => {
    if (!end) return;
    const patch: UpdateEventInput = { endDate: end };
    if (end < event.startDate) patch.startDate = end;
    onPatch(eventId, patch);
  };

  const toggleAssignee = (personId: string, role: "owner" | "attendee") => {
    if (role === "owner") {
      // A single owner per event: clicking selects (replacing any current
      // owner) or deselects if it was already the owner.
      const next = ownerSel.includes(personId) ? [] : [personId];
      setOwnerSel(next);
      debouncedText({ ownerIds: next });
      return;
    }
    // Attendees are multi-select.
    const next = attendeeSel.includes(personId)
      ? attendeeSel.filter((id) => id !== personId)
      : [...attendeeSel, personId];
    setAttendeeSel(next);
    debouncedText({ attendeeIds: next });
  };

  const singleDay = SINGLE_DAY_TYPES.includes(event.type);

  return (
    <>
      <div className="panel-scrim" onClick={onClose} />
      <div className="panel" data-testid="event-panel" role="dialog">
        <div className="panel-head">
          <h2>{temp ? "New event" : "Edit event"}</h2>
          <button
            className="icon-btn"
            data-testid="event-panel-close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="panel-body">
          <div className="field">
            <label htmlFor="ep-title">Title</label>
            <input
              id="ep-title"
              type="text"
              data-testid="event-panel-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                debouncedText({ title: e.target.value });
              }}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="ep-project">Project</label>
              <select
                id="ep-project"
                data-testid="event-panel-project"
                value={event.projectId}
                onChange={(e) => changeProject(e.target.value)}
              >
                {activeProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ep-type">Type</label>
              <select
                id="ep-type"
                data-testid="event-panel-type"
                value={event.type}
                onChange={(e) => changeType(e.target.value as EventType)}
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABEL[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="ep-subproject">Subproject</label>
            <select
              id="ep-subproject"
              data-testid="event-panel-subproject"
              value={event.subprojectId ?? ""}
              onChange={(e) =>
                onPatch(eventId, { subprojectId: e.target.value || null })
              }
            >
              <option value="">Project-level (none)</option>
              {projectSubprojects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <div className="field">
              <label>Start</label>
              <DatePicker
                value={event.startDate}
                onChange={changeStart}
                testid="event-panel-start"
              />
            </div>
            <div className="field">
              <label>End</label>
              <DatePicker
                value={event.endDate}
                onChange={changeEnd}
                min={event.startDate}
                disabled={singleDay}
                align="right"
                testid="event-panel-end"
              />
            </div>
          </div>

          <div className="field">
            <label>Owner</label>
            <div className="chips">
              {people.map((p) => {
                const sel = ownerSel.includes(p.id);
                return (
                  <button
                    key={p.id}
                    className="chip-toggle"
                    data-testid="owner-candidate"
                    data-person-name={p.name}
                    data-selected={sel ? "true" : "false"}
                    aria-pressed={sel}
                    onClick={() => toggleAssignee(p.id, "owner")}
                  >
                    <span className="chip-init">
                      {personInitials(p.name, p.initials)}
                    </span>
                    {p.name}
                  </button>
                );
              })}
              {people.length === 0 && (
                <span className="pr-role">Add people in the manager.</span>
              )}
            </div>
          </div>

          <div className="field">
            <label>Attendees</label>
            <div className="chips">
              {people.map((p) => {
                const sel = attendeeSel.includes(p.id);
                return (
                  <button
                    key={p.id}
                    className="chip-toggle"
                    data-testid="attendee-candidate"
                    data-person-name={p.name}
                    data-selected={sel ? "true" : "false"}
                    aria-pressed={sel}
                    onClick={() => toggleAssignee(p.id, "attendee")}
                  >
                    <span className="chip-init">
                      {personInitials(p.name, p.initials)}
                    </span>
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <label htmlFor="ep-notes">Notes</label>
            <textarea
              id="ep-notes"
              data-testid="event-panel-notes"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                debouncedText({ notes: e.target.value });
              }}
            />
          </div>

          <div className="done-row">
            <input
              id="ep-done"
              type="checkbox"
              data-testid="event-panel-done"
              checked={event.done}
              onChange={(e) => onPatch(eventId, { done: e.target.checked })}
            />
            <label htmlFor="ep-done" style={{ margin: 0 }}>
              Done
            </label>
          </div>
        </div>

        <div className="panel-foot">
          {!confirmDelete ? (
            <button
              className="danger-btn"
              data-testid="event-panel-delete"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          ) : (
            <button
              className="danger-btn confirm"
              data-testid="event-panel-delete-confirm"
              onClick={() => onDelete(eventId)}
            >
              Confirm delete
            </button>
          )}
          {confirmDelete && (
            <button className="pill-btn" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          )}
          <span className="spacer" />
          <span className="pr-role">Saves automatically</span>
        </div>
      </div>
    </>
  );
}
