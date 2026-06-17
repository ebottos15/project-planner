"use client";

import {
  WEEKDAY_LABEL,
  dayOfMonth,
  isWeekend,
  monthGridDays,
  sameMonth,
  todayYmd,
} from "@/lib/date";
import { placeEvents, weekWindow } from "@/lib/layout";
import type { EventWithAssignments, Project } from "@/lib/types";
import { EventCard } from "./EventCard";

interface Props {
  monthAnchor: string; // any ymd within the month
  events: EventWithAssignments[];
  projectMap: Map<string, Project>;
  onOpen: (id: string) => void;
  onCreateAt: (ymd: string) => void;
}

// Monday-first weekday labels.
const WEEK_LABELS = [1, 2, 3, 4, 5, 6, 0].map((i) => WEEKDAY_LABEL[i]);
const MONTH_LANE_STEP = 26;

export function MonthGrid({
  monthAnchor,
  events,
  projectMap,
  onOpen,
  onCreateAt,
}: Props) {
  const grid = monthGridDays(monthAnchor);
  const today = todayYmd();
  // Split into 6 week rows of 7.
  const weeks: string[][] = [];
  for (let i = 0; i < 6; i++) weeks.push(grid.slice(i * 7, i * 7 + 7));

  return (
    <div className="month">
      <div className="month-weekhead">
        {WEEK_LABELS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div className="month-body">
        {weeks.map((week, wi) => {
          const weekStart = week[0];
          const win = weekWindow(weekStart);
          const { placed } = placeEvents(events, win.from, win.to);
          return (
            <div className="month-week" key={wi}>
              <div className="month-week-cells">
                {week.map((d) => (
                  <div
                    key={d}
                    className="month-cell"
                    data-weekend={isWeekend(d) ? "true" : "false"}
                    data-today={d === today ? "true" : "false"}
                    data-out={sameMonth(d, monthAnchor) ? "false" : "true"}
                    onClick={() => onCreateAt(d)}
                  >
                    <span className="mc-num">{dayOfMonth(d)}</span>
                  </div>
                ))}
              </div>

              <div
                className="month-bars"
                style={{
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gridAutoRows: `${MONTH_LANE_STEP}px`,
                }}
              >
                {placed.map((pe) => (
                  <EventCard
                    key={pe.event.id}
                    event={pe.event}
                    project={projectMap.get(pe.event.projectId)}
                    clippedStart={pe.clippedStart}
                    clippedEnd={pe.clippedEnd}
                    compact
                    style={{
                      gridColumn: `${pe.startCol + 1} / span ${pe.span}`,
                      gridRow: pe.lane + 1,
                    }}
                    onOpen={onOpen}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
