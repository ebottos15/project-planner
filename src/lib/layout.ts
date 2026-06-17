/**
 * Lane-packing for spanning bars. Given items with start/end dates and a
 * visible day window, compute each item's column offset, span, and lane (row)
 * so overlapping bars never collide. Used for both subproject bands and events.
 */
import { addDays, daysBetween } from "@/lib/date";
import type { EventWithAssignments } from "@/lib/types";

export interface SpanItem {
  id: string;
  startDate: string;
  endDate: string;
}

export interface Placed<T extends SpanItem> {
  item: T;
  /** 0-based column index of the first visible day of this item. */
  startCol: number;
  /** Number of day columns the bar spans within the window (>= 1). */
  span: number;
  /** 0-based lane (row) within the timeline. */
  lane: number;
  clippedStart: boolean;
  clippedEnd: boolean;
}

/**
 * Place items onto lanes for a window [windowStart, windowEnd] (inclusive ymds).
 * Items fully outside the window are dropped. Greedy first-fit packing: items
 * are sorted by start (then longer first, then id), each placed in the first
 * lane whose last occupied column is before this item's start column.
 */
export function placeSpans<T extends SpanItem>(
  items: T[],
  windowStart: string,
  windowEnd: string,
): { placed: Placed<T>[]; laneCount: number } {
  const totalCols = daysBetween(windowStart, windowEnd) + 1;

  const visible = items.filter(
    (e) => e.startDate <= windowEnd && e.endDate >= windowStart,
  );

  const sorted = [...visible].sort((a, b) => {
    if (a.startDate !== b.startDate) return a.startDate < b.startDate ? -1 : 1;
    const da = daysBetween(a.startDate, a.endDate);
    const dbb = daysBetween(b.startDate, b.endDate);
    if (da !== dbb) return dbb - da;
    return a.id.localeCompare(b.id);
  });

  const laneEnds: number[] = [];
  const placed: Placed<T>[] = [];

  for (const item of sorted) {
    const clippedStart = item.startDate < windowStart;
    const clippedEnd = item.endDate > windowEnd;
    const startCol = Math.max(0, daysBetween(windowStart, item.startDate));
    const endCol = Math.min(totalCols - 1, daysBetween(windowStart, item.endDate));
    const span = Math.max(1, endCol - startCol + 1);

    let lane = laneEnds.findIndex((end) => end < startCol);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(endCol);
    } else {
      laneEnds[lane] = endCol;
    }

    placed.push({ item, startCol, span, lane, clippedStart, clippedEnd });
  }

  return { placed, laneCount: laneEnds.length };
}

export interface PlacedEvent {
  event: EventWithAssignments;
  startCol: number;
  span: number;
  lane: number;
  clippedStart: boolean;
  clippedEnd: boolean;
}

/** Back-compatible event placer built on placeSpans. */
export function placeEvents(
  events: EventWithAssignments[],
  windowStart: string,
  windowEnd: string,
): { placed: PlacedEvent[]; laneCount: number } {
  const { placed, laneCount } = placeSpans(events, windowStart, windowEnd);
  return {
    placed: placed.map((p) => ({
      event: p.item,
      startCol: p.startCol,
      span: p.span,
      lane: p.lane,
      clippedStart: p.clippedStart,
      clippedEnd: p.clippedEnd,
    })),
    laneCount,
  };
}

/** Number of distinct days an item covers (inclusive). */
export function eventDayCount(start: string, end: string): number {
  return daysBetween(start, end) + 1;
}

/** Convenience: window for a week given its Monday start. */
export function weekWindow(weekStart: string): { from: string; to: string } {
  return { from: weekStart, to: addDays(weekStart, 6) };
}
