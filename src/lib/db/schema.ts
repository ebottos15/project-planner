import {
  pgTable,
  uuid,
  text,
  boolean,
  date,
  integer,
  timestamp,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { EVENT_TYPES, ASSIGNMENT_ROLES } from "@/lib/types";

// The DB enum may physically still contain the legacy "phase" value on
// already-migrated databases; the app never uses it. EVENT_TYPES is the
// canonical app-level set (meeting/deadline/milestone/time_off/reminder).
export const eventTypeEnum = pgEnum("event_type", EVENT_TYPES);
export const assignmentRoleEnum = pgEnum("assignment_role", ASSIGNMENT_ROLES);

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  color: text("color").notNull(),
  icon: text("icon"),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const subprojects = pgTable(
  "subprojects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    shade: text("shade"),
    order: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    projectIdx: index("subprojects_project_idx").on(t.projectId),
  }),
);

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
    subprojectId: uuid("subproject_id").references(() => subprojects.id, {
      onDelete: "set null",
    }),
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
    subprojectIdx: index("events_subproject_idx").on(t.subprojectId),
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
  subprojects: many(subprojects),
}));

export const subprojectsRelations = relations(subprojects, ({ one, many }) => ({
  project: one(projects, {
    fields: [subprojects.projectId],
    references: [projects.id],
  }),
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
  subproject: one(subprojects, {
    fields: [events.subprojectId],
    references: [subprojects.id],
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
