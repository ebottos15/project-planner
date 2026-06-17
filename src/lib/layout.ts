/**
 * Lane-packing for spanning bars. Given events and a visible day window,
 * compute each event's column offset, span, and lane (row) so overlapping
 * bars never collide.
 */
import { addDays, daysBetween } from "@/lib/date";
import type { EventWithAssignments } from "@/lib/types";

export interface PlacedEvent {
  event: EventWithAssignments;
  /** 0-based column index of the first visible day of this event. */
  startCol: number;
  /** Number of day columns the bar spans within the window (>= 1). */
  span: number;
  /** 0-based lane (row) within the timeline. */
  lane: number;
  /** True when the event actually starts before the visible window. */
  clippedStart: boolean;
  /** True when the event actually ends after the visible window. */
  clippedEnd: boolean;
}

/**
 * Place events onto lanes for a window [windowStart, windowEnd] (inclusive ymds).
 * Events fully outside the window are dropped. Greedy first-fit packing:
 * events are sorted by start (then longer first), each placed in the first lane
 * whose last occupied column is before this event's start column.
 */
export function placeEvents(
  events: EventWithAssignments[],
  windowStart: string,
  windowEnd: string,
): { placed: PlacedEvent[]; laneCount: number } {
  const totalCols = daysBetween(windowStart, windowEnd) + 1;

  const visible = events.filter(
    (e) => e.startDate <= windowEnd && e.endDate >= windowStart,
  );

  // Stable sort: earlier start first, then longer span first, then title.
  const sorted = [...visible].sort((a, b) => {
    if (a.startDate !== b.startDate) return a.startDate < b.startDate ? -1 : 1;
    const da = daysBetween(a.startDate, a.endDate);
    const dbb = daysBetween(b.startDate, b.endDate);
    if (da !== dbb) return dbb - da;
    return a.title.localeCompare(b.title);
  });

  // laneEnds[i] = last occupied column index in lane i.
  const laneEnds: number[] = [];
  const placed: PlacedEvent[] = [];

  for (const event of sorted) {
    const clippedStart = event.startDate < windowStart;
    const clippedEnd = event.endDate > windowEnd;
    const startCol = Math.max(0, daysBetween(windowStart, event.startDate));
    const endCol = Math.min(totalCols - 1, daysBetween(windowStart, event.endDate));
    const span = Math.max(1, endCol - startCol + 1);

    let lane = laneEnds.findIndex((end) => end < startCol);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(endCol);
    } else {
      laneEnds[lane] = endCol;
    }

    placed.push({ event, startCol, span, lane, clippedStart, clippedEnd });
  }

  return { placed, laneCount: laneEnds.length };
}

/** Number of distinct days an event covers (inclusive). */
export function eventDayCount(start: string, end: string): number {
  return daysBetween(start, end) + 1;
}

/** Convenience: window for a week given its Monday start. */
export function weekWindow(weekStart: string): { from: string; to: string } {
  return { from: weekStart, to: addDays(weekStart, 6) };
}
