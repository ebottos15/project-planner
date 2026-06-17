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
import { placeEvents } from "@/lib/layout";
import type { EventWithAssignments, Project, UpdateEventInput } from "@/lib/types";
import { EventCard } from "./EventCard";

interface Props {
  windowStart: string;
  windowEnd: string;
  events: EventWithAssignments[];
  projectMap: Map<string, Project>;
  onOpen: (id: string) => void;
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

const LANE_STEP = 36; // row height + gap

export function TimelineGrid({
  windowStart,
  windowEnd,
  events,
  projectMap,
  onOpen,
  onPatch,
  onCreateAt,
}: Props) {
  const days = enumerateDays(windowStart, windowEnd);
  const ncol = days.length;
  const today = todayYmd();
  const gridRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const { placed, laneCount } = placeEvents(events, windowStart, windowEnd);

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
      <div
        className="day-head"
        style={{ gridTemplateColumns: `repeat(${ncol}, 1fr)` }}
      >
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
          gridTemplateColumns: `repeat(${ncol}, 1fr)`,
          gridAutoRows: `${LANE_STEP}px`,
          minHeight: Math.max(laneCount, 2) * LANE_STEP + 40,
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

        {/* today line */}
        {today >= windowStart && today <= windowEnd && (
          <div
            className="today-line"
            style={{
              left: `calc(${(daysBetween(windowStart, today) + 0.5) / ncol * 100}%)`,
            }}
          />
        )}

        {placed.length === 0 && (
          <div className="empty-hint">No events in this range</div>
        )}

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
          return (
            <EventCard
              key={ev.id}
              event={ev}
              project={projectMap.get(ev.projectId)}
              clippedStart={clippedStart}
              clippedEnd={clippedEnd}
              dragging={isDragging}
              style={{
                gridColumn: `${startCol + 1} / span ${span}`,
                gridRow: pe.lane + 1,
                alignSelf: "center",
              }}
              onOpen={onOpen}
              onMoveStart={(e) => beginDrag(e, ev, "move")}
              onResizeStart={
                ev.type === "phase" || ev.type === "time_off"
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
