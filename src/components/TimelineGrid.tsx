"use client";

import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
} from "react";
import {
  addDays,
  daysBetween,
  dayOfMonth,
  enumerateDays,
  isWeekend,
  todayYmd,
  weekdayShort,
} from "@/lib/date";
import { placeEvents, placeSpans } from "@/lib/layout";
import type {
  EventWithAssignments,
  Project,
  Subproject,
  UpdateEventInput,
} from "@/lib/types";
import { eventColor } from "@/lib/ui";
import { EventCard } from "./EventCard";
import { SubprojectBand } from "./SubprojectBand";

interface Props {
  windowStart: string;
  windowEnd: string;
  events: EventWithAssignments[];
  subprojects: Subproject[];
  projectMap: Map<string, Project>;
  subprojectMap: Map<string, Subproject>;
  onOpen: (id: string) => void;
  onOpenSubproject: (id: string) => void;
  onPatch: (id: string, patch: UpdateEventInput) => void;
  onCreateAt: (ymd: string) => void;
}

interface DragState {
  id: string;
  mode: "move" | "start" | "end";
  origStart: string;
  origEnd: string;
  startClientX: number;
  colWidth: number;
  deltaDays: number;
}

// Row heights: bands sit above events. Event rows are taller now so a 2-line
// title plus icon + people chips fits without clipping.
const BAND_STEP = 30;
const LANE_STEP = 52;

// Multi-day (spannable / resizable) event types.
// Everything except single-day deadlines can be dragged to span multiple days.
// Fraction of a normal day-column width used for Saturday/Sunday.
const WEEKEND_FR = 0.34;

const SPANNABLE: ReadonlySet<string> = new Set([
  "meeting",
  "time_off",
  "milestone",
  "reminder",
]);

export function TimelineGrid({
  windowStart,
  windowEnd,
  events,
  subprojects,
  projectMap,
  subprojectMap,
  onOpen,
  onOpenSubproject,
  onPatch,
  onCreateAt,
}: Props) {
  const days = enumerateDays(windowStart, windowEnd);
  const ncol = days.length;
  const today = todayYmd();

  // Weekend columns are compressed to ~1/3 width to free up room for weekdays.
  const colUnits = days.map((d) => (isWeekend(d) ? WEEKEND_FR : 1));
  const colTemplate = colUnits.map((u) => `${u}fr`).join(" ");
  const totalUnits = colUnits.reduce((a, b) => a + b, 0);
  const gridRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const bands = placeSpans(subprojects, windowStart, windowEnd);
  const bandRows = bands.laneCount;
  const { placed, laneCount } = placeEvents(events, windowStart, windowEnd);

  const totalRows = bandRows + Math.max(laneCount, 1);

  // ----- drag handling
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  const colWidth = useCallback(() => {
    const el = gridRef.current;
    if (!el) return 1;
    return el.getBoundingClientRect().width / ncol;
  }, [ncol]);

  const beginDrag = (
    e: RPointerEvent,
    ev: EventWithAssignments,
    mode: "move" | "start" | "end",
  ) => {
    const cw = colWidth();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setDrag({
      id: ev.id,
      mode,
      origStart: ev.startDate,
      origEnd: ev.endDate,
      startClientX: e.clientX,
      colWidth: cw,
      deltaDays: 0,
    });
  };

  const onPointerMove = (e: RPointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const raw = (e.clientX - d.startClientX) / d.colWidth;
    const delta = Math.round(raw);
    if (delta !== d.deltaDays) {
      setDrag({ ...d, deltaDays: delta });
    }
  };

  const endDrag = () => {
    const d = dragRef.current;
    if (!d) return;
    const patch = computePatch(d);
    setDrag(null);
    if (patch) onPatch(d.id, patch);
  };

  // Preview-adjusted dates for the dragging event.
  const previewDates = (
    ev: EventWithAssignments,
  ): { start: string; end: string } => {
    const d = drag;
    if (!d || d.id !== ev.id) return { start: ev.startDate, end: ev.endDate };
    if (d.mode === "move") {
      return {
        start: addDays(d.origStart, d.deltaDays),
        end: addDays(d.origEnd, d.deltaDays),
      };
    }
    if (d.mode === "start") {
      let s = addDays(d.origStart, d.deltaDays);
      if (s > d.origEnd) s = d.origEnd;
      return { start: s, end: d.origEnd };
    }
    let en = addDays(d.origEnd, d.deltaDays);
    if (en < d.origStart) en = d.origStart;
    return { start: d.origStart, end: en };
  };

  return (
    <div className="timeline">
      <div className="day-head" style={{ gridTemplateColumns: colTemplate }}>
        {days.map((d) => (
          <div
            key={d}
            className="day-head-cell"
            data-weekend={isWeekend(d) ? "true" : "false"}
            data-today={d === today ? "true" : "false"}
          >
            <span className="dwk">{weekdayShort(d)}</span>
            <span className="dnum">{dayOfMonth(d)}</span>
          </div>
        ))}
      </div>

      <div
        ref={gridRef}
        className="lanes"
        style={{
          gridTemplateColumns: colTemplate,
          gridTemplateRows: `repeat(${bandRows}, ${BAND_STEP}px) repeat(${Math.max(
            laneCount,
            1,
          )}, ${LANE_STEP}px)`,
          minHeight:
            bandRows * BAND_STEP + Math.max(laneCount, 2) * LANE_STEP + 40,
        }}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={(e) => {
          if (e.currentTarget !== e.target) return;
          onCreateAt(windowStart);
        }}
      >
        {/* per-column tinted background + grid lines */}
        {days.map((d, i) => (
          <div
            key={d}
            className="col-bg"
            data-weekend={isWeekend(d) ? "true" : "false"}
            style={{ gridColumn: i + 1, gridRow: `1 / -1` }}
          />
        ))}

        {/* today line — positioned by cumulative fractional column widths */}
        {today >= windowStart && today <= windowEnd && (
          <div
            className="today-line"
            style={{
              left: `${
                ((colUnits.slice(0, daysBetween(windowStart, today)).reduce((a, b) => a + b, 0) +
                  colUnits[daysBetween(windowStart, today)] / 2) /
                  totalUnits) *
                100
              }%`,
            }}
          />
        )}

        {placed.length === 0 && bands.placed.length === 0 && (
          <div className="empty-hint">No events in this range</div>
        )}

        {/* subproject bands (top lane group) */}
        {bands.placed.map((pb) => {
          const sp = pb.item;
          return (
            <SubprojectBand
              key={sp.id}
              subproject={sp}
              project={projectMap.get(sp.projectId)}
              clippedStart={pb.clippedStart}
              clippedEnd={pb.clippedEnd}
              style={{
                gridColumn: `${pb.startCol + 1} / span ${pb.span}`,
                gridRow: pb.lane + 1,
                alignSelf: "center",
              }}
              onOpen={onOpenSubproject}
            />
          );
        })}

        {/* events (below the bands) */}
        {placed.map((pe) => {
          const ev = pe.event;
          const isDragging = drag?.id === ev.id;
          const { start, end } = previewDates(ev);
          // Recompute column placement from preview dates so the bar follows the cursor.
          const startCol = Math.max(0, daysBetween(windowStart, start));
          const endCol = Math.min(ncol - 1, daysBetween(windowStart, end));
          const clippedStart = start < windowStart;
          const clippedEnd = end > windowEnd;
          const span = Math.max(1, Math.min(ncol, endCol) - startCol + 1);
          const color = eventColor(
            projectMap.get(ev.projectId)?.color,
            subprojectMap.get(ev.subprojectId ?? "")?.shade,
          );
          const spannable = SPANNABLE.has(ev.type);
          return (
            <EventCard
              key={ev.id}
              event={ev}
              color={color}
              clippedStart={clippedStart}
              clippedEnd={clippedEnd}
              dragging={isDragging}
              style={{
                gridColumn: `${startCol + 1} / span ${span}`,
                gridRow: bandRows + pe.lane + 1,
                alignSelf: "center",
              }}
              onOpen={onOpen}
              onMoveStart={(e) => beginDrag(e, ev, "move")}
              onResizeStart={
                spannable
                  ? (e, _ev, edge) =>
                      beginDrag(e, ev, edge === "start" ? "start" : "end")
                  : undefined
              }
            />
          );
        })}
      </div>
    </div>
  );
}

function computePatch(d: DragState): UpdateEventInput | null {
  if (d.deltaDays === 0) return null;
  if (d.mode === "move") {
    return {
      startDate: addDays(d.origStart, d.deltaDays),
      endDate: addDays(d.origEnd, d.deltaDays),
    };
  }
  if (d.mode === "start") {
    let s = addDays(d.origStart, d.deltaDays);
    if (s > d.origEnd) s = d.origEnd; // never cross
    return { startDate: s };
  }
  let en = addDays(d.origEnd, d.deltaDays);
  if (en < d.origStart) en = d.origStart;
  return { endDate: en };
}
