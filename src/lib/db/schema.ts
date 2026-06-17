import {
  pgTable,
  uuid,
  text,
  boolean,
  date,
  timestamp,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { EVENT_TYPES, ASSIGNMENT_ROLES } from "@/lib/types";

export const eventTypeEnum = pgEnum("event_type", EVENT_TYPES);
export const assignmentRoleEnum = pgEnum("assignment_role", ASSIGNMENT_ROLES);

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  color: text("color").notNull(),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const people = pgTable("people", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  role: text("role"),
  initials: text("initials"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    type: eventTypeEnum("type").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    allDay: boolean("all_day").notNull().default(true),
    notes: text("notes").notNull().default(""),
    done: boolean("done").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    projectIdx: index("events_project_idx").on(t.projectId),
    dateIdx: index("events_date_idx").on(t.startDate, t.endDate),
  }),
);

export const eventAssignments = pgTable(
  "event_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    role: assignmentRoleEnum("role").notNull(),
  },
  (t) => ({
    eventIdx: index("assignments_event_idx").on(t.eventId),
    personIdx: index("assignments_person_idx").on(t.personId),
  }),
);

export const projectsRelations = relations(projects, ({ many }) => ({
  events: many(events),
}));

export const peopleRelations = relations(people, ({ many }) => ({
  assignments: many(eventAssignments),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  project: one(projects, {
    fields: [events.projectId],
    references: [projects.id],
  }),
  assignments: many(eventAssignments),
}));

export const eventAssignmentsRelations = relations(eventAssignments, ({ one }) => ({
  event: one(events, {
    fields: [eventAssignments.eventId],
    references: [events.id],
  }),
  person: one(people, {
    fields: [eventAssignments.personId],
    references: [people.id],
  }),
}));
