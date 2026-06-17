/**
 * Single-sourced data contract for the whole app.
 * UI, data layer, server actions, seed and tests all import from here.
 */

// NOTE: `phase` is intentionally gone — phases are now Subprojects (dated bands).
export const EVENT_TYPES = [
  "meeting",
  "deadline",
  "milestone",
  "time_off",
  "reminder",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Types that are a single point in time (end locked to start). */
export const SINGLE_DAY_TYPES: EventType[] = ["deadline"];

/** Types rendered as a compact point marker rather than a tall 2-line bar. */
export const POINT_TYPES: EventType[] = ["deadline"];

export const ASSIGNMENT_ROLES = ["owner", "attendee"] as const;
export type AssignmentRole = (typeof ASSIGNMENT_ROLES)[number];

export interface Project {
  id: string;
  name: string;
  color: string; // hex — the project's identity / base colour
  icon: string | null; // lucide icon name, e.g. "Bot"
  archived: boolean;
  createdAt: string; // ISO timestamp
}

export interface Subproject {
  id: string;
  projectId: string;
  name: string;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD"
  shade: string | null; // hex shade derived from the parent base colour
  order: number;
  createdAt: string;
}

export interface Person {
  id: string;
  name: string;
  role: string | null;
  initials: string | null;
  createdAt: string;
}

export interface EventAssignment {
  id: string;
  eventId: string;
  personId: string;
  role: AssignmentRole;
}

export interface CalendarEvent {
  id: string;
  projectId: string;
  subprojectId: string | null; // optional membership in a subproject (phase)
  title: string;
  type: EventType;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD" (== startDate for single-day types)
  allDay: boolean;
  notes: string;
  done: boolean;
  createdAt: string;
  updatedAt: string;
}

/** An assignment joined with the person it points to (for rendering chips). */
export interface AssignedPerson {
  assignmentId: string;
  personId: string;
  role: AssignmentRole;
  person: Person;
}

/** The shape the UI works with: an event plus its resolved owners/attendees. */
export interface EventWithAssignments extends CalendarEvent {
  assignments: AssignedPerson[];
}

/* ------------------------------------------------------------------- inputs */

export interface CreateEventInput {
  projectId: string;
  subprojectId?: string | null;
  title: string;
  type: EventType;
  startDate: string;
  endDate: string;
  allDay?: boolean;
  notes?: string;
  done?: boolean;
  ownerIds?: string[];
  attendeeIds?: string[];
}

export interface UpdateEventInput {
  title?: string;
  projectId?: string;
  subprojectId?: string | null;
  type?: EventType;
  startDate?: string;
  endDate?: string;
  allDay?: boolean;
  notes?: string;
  done?: boolean;
  ownerIds?: string[];
  attendeeIds?: string[];
}

export interface CreateProjectInput {
  name: string;
  color: string;
  icon?: string | null;
}

export interface UpdateProjectInput {
  name?: string;
  color?: string;
  icon?: string | null;
  archived?: boolean;
}

export interface CreateSubprojectInput {
  projectId: string;
  name: string;
  startDate: string;
  endDate: string;
  shade?: string | null;
  order?: number;
}

export interface UpdateSubprojectInput {
  name?: string;
  startDate?: string;
  endDate?: string;
  shade?: string | null;
  order?: number;
}

export interface CreatePersonInput {
  name: string;
  role?: string | null;
  initials?: string | null;
}

export interface UpdatePersonInput {
  name?: string;
  role?: string | null;
  initials?: string | null;
}

export type CalendarView = "day" | "week" | "month";

/** Derive initials from a name when none are supplied. */
export function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
