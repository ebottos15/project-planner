"use client";

import type { CSSProperties } from "react";
import type { Project, Subproject } from "@/lib/types";
import { projectIcon, subprojectColor } from "@/lib/ui";

interface Props {
  subproject: Subproject;
  project: Project | undefined;
  clippedStart?: boolean;
  clippedEnd?: boolean;
  compact?: boolean;
  style?: CSSProperties;
  onOpen: (id: string) => void;
}

export function SubprojectBand({
  subproject,
  project,
  clippedStart,
  clippedEnd,
  compact,
  style,
  onOpen,
}: Props) {
  const color = subprojectColor(subproject, project);
  const Pi = projectIcon(project?.icon);

  return (
    <div
      className={[
        "band",
        compact ? "band-compact" : "",
        clippedStart ? "ev-clip-start" : "",
        clippedEnd ? "ev-clip-end" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-testid="subproject-band"
      data-subproject-id={subproject.id}
      data-subproject-name={subproject.name}
      style={{ ...style, ["--ev-color" as string]: color }}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(subproject.id);
      }}
      role="button"
      tabIndex={0}
    >
      {!compact && (
        <span className="band-icon" aria-hidden>
          <Pi size={13} strokeWidth={2.25} />
        </span>
      )}
      <span className="band-title">{subproject.name}</span>
    </div>
  );
}
