"use client";

import {
  WEEKDAY_LABEL,
  dayOfMonth,
  isWeekend,
  monthGridDays,
  sameMonth,
  todayYmd,
} from "@/lib/date";
import { placeEvents, placeSpans, weekWindow } from "@/lib/layout";
import type { EventWithAssignments, Project, Subproject } from "@/lib/types";
import { eventColor } from "@/lib/ui";
import { EventCard } from "./EventCard";
import { SubprojectBand } from "./SubprojectBand";

interface Props {
  monthAnchor: string; // any ymd within the month
  events: EventWithAssignments[];
  subprojects: Subproject[];
  projectMap: Map<string, Project>;
  subprojectMap: Map<string, Subproject>;
  onOpen: (id: string) => void;
  onOpenSubproject: (id: string) => void;
  onCreateAt: (ymd: string) => void;
}

// Monday-first weekday labels.
const WEEK_LABELS = [1, 2, 3, 4, 5, 6, 0].map((i) => WEEKDAY_LABEL[i]);
const MONTH_BAND_STEP = 22;
const MONTH_LANE_STEP = 38;
// Monday-first: columns 6 & 7 are Sat/Sun, compressed to ~1/3 width.
const MONTH_COLS = "1fr 1fr 1fr 1fr 1fr 0.34fr 0.34fr";

export function MonthGrid({
  monthAnchor,
  events,
  subprojects,
  projectMap,
  subprojectMap,
  onOpen,
  onOpenSubproject,
  onCreateAt,
}: Props) {
  const grid = monthGridDays(monthAnchor);
  const today = todayYmd();
  // Split into 6 week rows of 7.
  const weeks: string[][] = [];
  for (let i = 0; i < 6; i++) weeks.push(grid.slice(i * 7, i * 7 + 7));

  return (
    <div className="month">
      <div className="month-weekhead" style={{ gridTemplateColumns: MONTH_COLS }}>
        {WEEK_LABELS.map((w, i) => (
          <div key={w} data-weekend={i >= 5 ? "true" : "false"}>
            {w}
          </div>
        ))}
      </div>
      <div className="month-body">
        {weeks.map((week, wi) => {
          const weekStart = week[0];
          const win = weekWindow(weekStart);
          const bands = placeSpans(subprojects, win.from, win.to);
          const { placed } = placeEvents(events, win.from, win.to);
          return (
            <div className="month-week" key={wi}>
              <div
                className="month-week-cells"
                style={{ gridTemplateColumns: MONTH_COLS }}
              >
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
                className="month-bands"
                style={{
                  gridTemplateColumns: MONTH_COLS,
                  gridAutoRows: `${MONTH_BAND_STEP}px`,
                }}
              >
                {bands.placed.map((pb) => (
                  <SubprojectBand
                    key={pb.item.id}
                    subproject={pb.item}
                    project={projectMap.get(pb.item.projectId)}
                    clippedStart={pb.clippedStart}
                    clippedEnd={pb.clippedEnd}
                    compact
                    style={{
                      gridColumn: `${pb.startCol + 1} / span ${pb.span}`,
                      gridRow: pb.lane + 1,
                    }}
                    onOpen={onOpenSubproject}
                  />
                ))}
              </div>

              <div
                className="month-bars"
                style={{
                  gridTemplateColumns: MONTH_COLS,
                  gridAutoRows: `${MONTH_LANE_STEP}px`,
                }}
              >
                {placed.map((pe) => {
                  const ev = pe.event;
                  const color = eventColor(
                    projectMap.get(ev.projectId)?.color,
                    subprojectMap.get(ev.subprojectId ?? "")?.shade,
                  );
                  return (
                    <EventCard
                      key={ev.id}
                      event={ev}
                      color={color}
                      clippedStart={pe.clippedStart}
                      clippedEnd={pe.clippedEnd}
                      compact
                      style={{
                        gridColumn: `${pe.startCol + 1} / span ${pe.span}`,
                        gridRow: pe.lane + 1,
                      }}
                      onOpen={onOpen}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
