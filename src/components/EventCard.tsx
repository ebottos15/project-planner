"use client";

import type { CSSProperties, PointerEvent as RPointerEvent } from "react";
import type { EventWithAssignments } from "@/lib/types";
import { eventTypeConfig, isTemp, personInitials } from "@/lib/ui";

interface Props {
  event: EventWithAssignments;
  /** Resolved accent colour (subproject shade ?? project base). */
  color: string;
  clippedStart?: boolean;
  clippedEnd?: boolean;
  style?: CSSProperties;
  dragging?: boolean;
  onOpen: (id: string) => void;
  /** Enables drag-to-move on the bar body. */
  onMoveStart?: (e: RPointerEvent, event: EventWithAssignments) => void;
  /** Enables resize from an edge. */
  onResizeStart?: (
    e: RPointerEvent,
    event: EventWithAssignments,
    edge: "start" | "end",
  ) => void;
  compact?: boolean;
}

export function EventCard({
  event,
  color,
  clippedStart,
  clippedEnd,
  style,
  dragging,
  onOpen,
  onMoveStart,
  onResizeStart,
  compact,
}: Props) {
  const temp = isTemp(event.id);
  const { Icon, point } = eventTypeConfig[event.type];
  const owners = event.assignments.filter((a) => a.role === "owner");
  const attendees = event.assignments.filter((a) => a.role === "attendee");
  const shown = [...owners, ...attendees].slice(0, 3);

  const handlePointerDown = (e: RPointerEvent) => {
    if (temp) return;
    if (e.button !== 0) return;
    onMoveStart?.(e, event);
  };

  return (
    <div
      className={[
        "event",
        point ? "event-point" : "",
        clippedStart ? "ev-clip-start" : "",
        clippedEnd ? "ev-clip-end" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-testid="event-card"
      data-event-id={event.id}
      data-event-title={event.title}
      data-type={event.type}
      data-done={event.done ? "true" : "false"}
      data-temp={temp ? "true" : "false"}
      data-dragging={dragging ? "true" : "false"}
      style={{ ...style, ["--ev-color" as string]: color }}
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(event.id);
      }}
      role="button"
      tabIndex={0}
    >
      {!temp && !compact && onResizeStart && !clippedStart && (
        <div
          className="resize-handle left"
          onPointerDown={(e) => {
            e.stopPropagation();
            onResizeStart(e, event, "start");
          }}
        />
      )}
      <span className="ev-icon" aria-hidden>
        <Icon size={13} strokeWidth={2.25} />
      </span>
      <span className="ev-title">{event.title}</span>
      {shown.length > 0 && !point && (
        <span className="ev-avatars">
          {shown.map((a) => (
            <span key={a.assignmentId} className="chip" title={a.person.name}>
              {personInitials(a.person.name, a.person.initials)}
            </span>
          ))}
        </span>
      )}
      {!temp && !compact && onResizeStart && !clippedEnd && (
        <div
          className="resize-handle right"
          onPointerDown={(e) => {
            e.stopPropagation();
            onResizeStart(e, event, "end");
          }}
        />
      )}
    </div>
  );
}
