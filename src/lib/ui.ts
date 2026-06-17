import type { EventType } from "@/lib/types";
import { deriveInitials } from "@/lib/types";

export const TYPE_ICON: Record<EventType, string> = {
  meeting: "●", // ●
  deadline: "◆", // ◆
  time_off: "☀", // ☀
  phase: "▬", // ▬
};

export const TYPE_LABEL: Record<EventType, string> = {
  meeting: "Meeting",
  deadline: "Deadline",
  time_off: "Time off",
  phase: "Phase",
};

export const SINGLE_DAY_TYPES: EventType[] = ["meeting", "deadline"];

export const PROJECT_COLORS = [
  "#8b5cf6",
  "#ec4899",
  "#f43f5e",
  "#f59e0b",
  "#10b981",
  "#06b6d4",
  "#3b82f6",
  "#a3e635",
];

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
