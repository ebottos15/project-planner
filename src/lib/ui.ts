import {
  Users,
  Flag,
  Milestone,
  Plane,
  Bell,
  Rocket,
  Layers,
  Box,
  Cpu,
  Code,
  Compass,
  Target,
  Zap,
  Star,
  Beaker,
  Briefcase,
  Hammer,
  PenTool,
  Globe,
  GitBranch,
  Database,
  Bot,
  Sparkles,
  Map as MapIcon,
  Folder,
  Activity,
  Grid,
  Boxes,
  Circle,
  type LucideIcon,
} from "lucide-react";
import type { EventType, Project, Subproject } from "@/lib/types";
import { deriveInitials } from "@/lib/types";

export { SINGLE_DAY_TYPES, POINT_TYPES } from "@/lib/types";
export { PROJECT_PALETTE, deriveShades, isHexColor } from "@/lib/colors";

/**
 * The single source of truth for how each event type is labelled, iconed and
 * styled. Every view reads from here.
 *  - `styleKind` drives the timeline treatment (see globals.css [data-type]).
 *  - `point` marks types that render as a marker rather than a span.
 */
export interface EventTypeConfig {
  label: string;
  Icon: LucideIcon;
  point: boolean;
}

export const eventTypeConfig: Record<EventType, EventTypeConfig> = {
  meeting: { label: "Meeting", Icon: Users, point: false },
  deadline: { label: "Deadline", Icon: Flag, point: true },
  milestone: { label: "Milestone", Icon: Milestone, point: false },
  time_off: { label: "Time off", Icon: Plane, point: false },
  reminder: { label: "Reminder", Icon: Bell, point: false },
};

export const TYPE_LABEL: Record<EventType, string> = Object.fromEntries(
  Object.entries(eventTypeConfig).map(([k, v]) => [k, v.label]),
) as Record<EventType, string>;

// Fallback for any unrecognised type (e.g. a legacy "phase" row that predates
// the subproject migration), so an unexpected value can never crash a view.
const FALLBACK_TYPE_CONFIG: EventTypeConfig = {
  label: "Event",
  Icon: Circle,
  point: false,
};

export function typeConfig(type: string): EventTypeConfig {
  return (
    (eventTypeConfig as Record<string, EventTypeConfig>)[type] ??
    FALLBACK_TYPE_CONFIG
  );
}

/* --------------------------------------------------------------- project icons */

/** Curated lucide icon set for projects, keyed by their lucide name. */
export const PROJECT_ICONS: Record<string, LucideIcon> = {
  Rocket,
  Layers,
  Box,
  Cpu,
  Code,
  Compass,
  Flag,
  Target,
  Zap,
  Star,
  Beaker,
  Briefcase,
  Hammer,
  PenTool,
  Globe,
  GitBranch,
  Database,
  Bot,
  Sparkles,
  Map: MapIcon,
  Folder,
  Activity,
  Grid,
  Boxes,
};

export const PROJECT_ICON_NAMES = Object.keys(PROJECT_ICONS);
export const DEFAULT_PROJECT_ICON = "Folder";

export function projectIcon(name: string | null | undefined): LucideIcon {
  return (name && PROJECT_ICONS[name]) || Folder;
}

/* --------------------------------------------------------------- colour resolve */

/** The accent colour of an event: its subproject shade if set, else project base. */
export function eventColor(
  projectColor: string | undefined,
  subprojectShade: string | null | undefined,
): string {
  return subprojectShade || projectColor || "#8b5cf6";
}

export function subprojectColor(sp: Subproject, project: Project | undefined): string {
  return sp.shade || project?.color || "#8b5cf6";
}

/* ------------------------------------------------------------------- misc */

export function personInitials(name: string, initials: string | null): string {
  return initials && initials.trim() ? initials : deriveInitials(name);
}

let counter = 0;
export function tempId(): string {
  counter += 1;
  return `temp-${counter}`;
}

export function isTemp(id: string): boolean {
  return id.startsWith("temp-");
}
