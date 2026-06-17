/**
 * Single-sourced data contract for the whole app.
 * UI, data layer, server actions, seed and tests all import from here.
 */

export const EVENT_TYPES = ["meeting", "deadline", "time_off", "phase"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const ASSIGNMENT_ROLES = ["owner", "attendee"] as const;
export type AssignmentRole = (typeof ASSIGNMENT_ROLES)[number];

export interface Project {
  id: string;
  name: string;
  color: string; // hex, e.g. "#8b5cf6"
  archived: boolean;
  createdAt: string; // ISO timestamp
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
  title: string;
  type: EventType;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD" (== startDate for single-day)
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

/** Payload for creating an event. */
export interface CreateEventInput {
  projectId: string;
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

/** Partial payload for editing an event. Assignments, if provided, replace existing ones. */
export interface UpdateEventInput {
  title?: string;
  projectId?: string;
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
}

export interface UpdateProjectInput {
  name?: string;
  color?: string;
  archived?: boolean;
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
