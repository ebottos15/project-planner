"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import {
  MONTH_LABEL,
  WEEKDAY_LABEL,
  dayOfMonth,
  monthGridDays,
  parseYmd,
  sameMonth,
  shortDate,
  startOfMonth,
  todayYmd,
} from "@/lib/date";

// Monday-first single-letter weekday headers.
const WD = [1, 2, 3, 4, 5, 6, 0].map((i) => WEEKDAY_LABEL[i][0]);

interface Props {
  value: string; // "YYYY-MM-DD"
  onChange: (ymd: string) => void;
  /** Disable days before this date (e.g. an end date can't precede the start). */
  min?: string;
  disabled?: boolean;
  /** Which edge the popover aligns to (right for fields near the panel edge). */
  align?: "left" | "right";
  /** Narrower popover for tight containers like the sidebar. */
  compact?: boolean;
  testid?: string;
}

export function DatePicker({
  value,
  onChange,
  min,
  disabled,
  align = "left",
  compact,
  testid,
}: Props) {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(value || todayYmd());
  const ref = useRef<HTMLDivElement>(null);

  // Keep the visible month in sync with the selected value.
  useEffect(() => {
    setViewMonth(value || todayYmd());
  }, [value]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const days = monthGridDays(viewMonth);
  const today = todayYmd();
  const viewDate = parseYmd(startOfMonth(viewMonth));

  const stepMonth = (dir: number) => {
    const m = new Date(
      Date.UTC(viewDate.getUTCFullYear(), viewDate.getUTCMonth() + dir, 1),
    );
    const mm = String(m.getUTCMonth() + 1).padStart(2, "0");
    setViewMonth(`${m.getUTCFullYear()}-${mm}-01`);
  };

  return (
    <div className="datepicker" ref={ref}>
      <button
        type="button"
        className="datepicker-trigger"
        data-testid={testid}
        data-value={value}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
      >
        <Calendar size={14} />
        <span>{value ? shortDate(value, true) : "Pick a date"}</span>
      </button>

      {open && !disabled && (
        <div
          className={`datepicker-pop ${align === "right" ? "align-right" : ""} ${
            compact ? "compact" : ""
          }`}
          role="dialog"
        >
          <div className="dp-head">
            <button
              type="button"
              className="dp-nav"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="dp-month">
              {MONTH_LABEL[viewDate.getUTCMonth()]} {viewDate.getUTCFullYear()}
            </span>
            <button
              type="button"
              className="dp-nav"
              onClick={() => stepMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="dp-weekrow">
            {WD.map((w, i) => (
              <span key={i}>{w}</span>
            ))}
          </div>

          <div className="dp-grid">
            {days.map((d) => {
              const isDisabled = min ? d < min : false;
              return (
                <button
                  key={d}
                  type="button"
                  className="dp-day"
                  data-selected={d === value ? "true" : "false"}
                  data-today={d === today ? "true" : "false"}
                  data-out={sameMonth(d, viewMonth) ? "false" : "true"}
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(d);
                    setOpen(false);
                  }}
                >
                  {dayOfMonth(d)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
