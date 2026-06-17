"use client";

import type { CalendarView } from "@/lib/types";

interface Props {
  view: CalendarView;
  rangeLabel: string;
  showDone: boolean;
  onView: (v: CalendarView) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onToggleDone: () => void;
  onCreate: () => void;
}

export function Header({
  view,
  rangeLabel,
  showDone,
  onView,
  onPrev,
  onNext,
  onToday,
  onToggleDone,
  onCreate,
}: Props) {
  return (
    <header className="header">
      <div className="stepper">
        <button
          className="icon-btn"
          data-testid="range-prev"
          onClick={onPrev}
          aria-label="Previous period"
        >
          ‹
        </button>
        <button
          className="icon-btn"
          data-testid="range-next"
          onClick={onNext}
          aria-label="Next period"
        >
          ›
        </button>
        <button className="pill-btn" data-testid="range-today" onClick={onToday}>
          Today
        </button>
      </div>

      <div className="range-label" data-testid="range-label">
        {rangeLabel}
      </div>

      <div className="spacer" />

      <div className="seg">
        <button
          data-testid="view-day"
          data-active={view === "day" ? "true" : "false"}
          onClick={() => onView("day")}
        >
          Day
        </button>
        <button
          data-testid="view-week"
          data-active={view === "week" ? "true" : "false"}
          onClick={() => onView("week")}
        >
          Week
        </button>
        <button
          data-testid="view-month"
          data-active={view === "month" ? "true" : "false"}
          onClick={() => onView("month")}
        >
          Month
        </button>
      </div>

      <button
        className="toggle"
        data-testid="toggle-done"
        data-active={showDone ? "true" : "false"}
        onClick={onToggleDone}
        aria-pressed={showDone}
      >
        <span className="switch" />
        Show done
      </button>

      <button
        className="create-btn"
        data-testid="create-event-button"
        onClick={onCreate}
      >
        + Create
      </button>
    </header>
  );
}
