import { describe, it, expect } from "vitest";
import {
  addDays,
  daysBetween,
  startOfWeek,
  enumerateDays,
  monthGridDays,
} from "@/lib/date";
import { placeEvents } from "@/lib/layout";
import type { EventWithAssignments } from "@/lib/types";

/** Build a minimal EventWithAssignments fixture (no DB). */
function makeEvent(
  id: string,
  title: string,
  startDate: string,
  endDate: string,
): EventWithAssignments {
  return {
    id,
    projectId: "p1",
    title,
    type: "phase",
    startDate,
    endDate,
    allDay: true,
    notes: "",
    done: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    assignments: [],
  };
}

describe("date utils", () => {
  it("daysBetween counts whole days (b - a)", () => {
    expect(daysBetween("2026-06-18", "2026-06-19")).toBe(1);
    expect(daysBetween("2026-06-18", "2026-06-18")).toBe(0);
    expect(daysBetween("2026-06-19", "2026-06-18")).toBe(-1);
    expect(daysBetween("2026-06-01", "2026-07-01")).toBe(30);
  });

  it("addDays moves forward and backward, crossing month boundaries", () => {
    expect(addDays("2026-06-18", 1)).toBe("2026-06-19");
    expect(addDays("2026-06-30", 1)).toBe("2026-07-01");
    expect(addDays("2026-07-01", -1)).toBe("2026-06-30");
    expect(addDays("2026-06-18", 0)).toBe("2026-06-18");
  });

  it("startOfWeek returns the Monday of the week", () => {
    // 2026-06-17 is a Wednesday -> Monday 2026-06-15.
    expect(startOfWeek("2026-06-17")).toBe("2026-06-15");
    // A Monday maps to itself.
    expect(startOfWeek("2026-06-15")).toBe("2026-06-15");
    // A Sunday maps back to the previous Monday.
    expect(startOfWeek("2026-06-21")).toBe("2026-06-15");
    // Verify the returned day is actually a Monday.
    expect(new Date(startOfWeek("2026-06-17") + "T00:00:00Z").getUTCDay()).toBe(1);
  });

  it("enumerateDays is inclusive of both endpoints", () => {
    const days = enumerateDays("2026-06-18", "2026-06-22");
    expect(days).toEqual([
      "2026-06-18",
      "2026-06-19",
      "2026-06-20",
      "2026-06-21",
      "2026-06-22",
    ]);
    expect(days.length).toBe(5);
    // Single day window -> one entry.
    expect(enumerateDays("2026-06-18", "2026-06-18")).toEqual(["2026-06-18"]);
  });

  it("monthGridDays is always a 42-day Monday-first grid", () => {
    const grid = monthGridDays("2026-06-17");
    expect(grid.length).toBe(42);
    // Grid starts on a Monday.
    expect(new Date(grid[0] + "T00:00:00Z").getUTCDay()).toBe(1);
    // Different month -> still 42.
    expect(monthGridDays("2026-02-10").length).toBe(42);
  });
});

describe("placeEvents", () => {
  const windowStart = "2026-06-15"; // Monday
  const windowEnd = "2026-06-21"; // Sunday (7-day window)

  it("gives two overlapping multi-day events different lanes", () => {
    const a = makeEvent("a", "A", "2026-06-15", "2026-06-18");
    const b = makeEvent("b", "B", "2026-06-17", "2026-06-20");
    const { placed, laneCount } = placeEvents([a, b], windowStart, windowEnd);
    expect(placed.length).toBe(2);
    const lanes = placed.map((p) => p.lane).sort();
    expect(lanes).toEqual([0, 1]);
    expect(laneCount).toBe(2);
  });

  it("lets two non-overlapping events share lane 0", () => {
    const a = makeEvent("a", "A", "2026-06-15", "2026-06-16");
    const b = makeEvent("b", "B", "2026-06-18", "2026-06-19");
    const { placed, laneCount } = placeEvents([a, b], windowStart, windowEnd);
    expect(placed.length).toBe(2);
    for (const p of placed) expect(p.lane).toBe(0);
    expect(laneCount).toBe(1);
  });

  it("clamps startCol/span to the window and sets clipped flags", () => {
    // Event extends beyond both ends of the window.
    const e = makeEvent("e", "E", "2026-06-10", "2026-06-25");
    const { placed } = placeEvents([e], windowStart, windowEnd);
    expect(placed.length).toBe(1);
    const p = placed[0];
    expect(p.startCol).toBe(0); // clamped to window start
    expect(p.span).toBe(7); // full 7-day window
    expect(p.clippedStart).toBe(true);
    expect(p.clippedEnd).toBe(true);
  });

  it("computes startCol/span for an event inside the window", () => {
    // Starts day 2 (Wed 17th), ends day 3 (Thu 18th) of the window.
    const e = makeEvent("e", "E", "2026-06-17", "2026-06-18");
    const { placed } = placeEvents([e], windowStart, windowEnd);
    const p = placed[0];
    expect(p.startCol).toBe(2);
    expect(p.span).toBe(2);
    expect(p.clippedStart).toBe(false);
    expect(p.clippedEnd).toBe(false);
  });

  it("drops events fully outside the window", () => {
    const e = makeEvent("e", "E", "2026-07-01", "2026-07-05");
    const { placed, laneCount } = placeEvents([e], windowStart, windowEnd);
    expect(placed.length).toBe(0);
    expect(laneCount).toBe(0);
  });
});
