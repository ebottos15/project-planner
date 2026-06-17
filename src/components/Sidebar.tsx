"use client";

import { useState } from "react";
import type { Person, Project } from "@/lib/types";
import { PROJECT_COLORS, personInitials } from "@/lib/ui";

interface Props {
  projects: Project[];
  people: Person[];
  hiddenProjectIds: Set<string>;
  onToggleProject: (id: string) => void;
  onCreateProject: (name: string, color: string) => void;
  onOpenPeople: () => void;
}

export function Sidebar({
  projects,
  people,
  hiddenProjectIds,
  onToggleProject,
  onCreateProject,
  onOpenPeople,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PROJECT_COLORS[0]);

  const active = projects.filter((p) => !p.archived);

  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onCreateProject(n, color);
    setName("");
    setColor(PROJECT_COLORS[0]);
    setAdding(false);
  };

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">P</div>
        <div className="brand-name">Planner</div>
      </div>

      <div className="side-section">
        <div className="side-heading">
          <span>Projects</span>
          <button onClick={() => setAdding((v) => !v)} title="New project">
            + New
          </button>
        </div>

        {active.map((p) => {
          const isActive = !hiddenProjectIds.has(p.id);
          return (
            <button
              key={p.id}
              className="side-row"
              data-testid="project-filter"
              data-project-name={p.name}
              data-active={isActive ? "true" : "false"}
              onClick={() => onToggleProject(p.id)}
            >
              <span className="dot" style={{ background: p.color }} />
              <span className="row-name">{p.name}</span>
            </button>
          );
        })}

        {adding && (
          <div className="new-project-form">
            <input
              type="text"
              placeholder="Project name"
              value={name}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
                if (e.key === "Escape") setAdding(false);
              }}
            />
            <div className="color-swatches">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  className="color-swatch"
                  style={{ background: c }}
                  data-selected={c === color ? "true" : "false"}
                  onClick={() => setColor(c)}
                  aria-label={`color ${c}`}
                />
              ))}
            </div>
            <div className="new-project-row">
              <button className="create-btn" style={{ flex: 1 }} onClick={submit}>
                Add project
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="side-section">
        <div className="side-heading">
          <span>People</span>
          <button
            data-testid="people-manager-button"
            onClick={onOpenPeople}
            title="Manage people"
          >
            Manage
          </button>
        </div>
        {people.map((p) => (
          <div key={p.id} className="side-row" data-active="true">
            <span className="avatar">
              {personInitials(p.name, p.initials)}
            </span>
            <span className="row-name">{p.name}</span>
          </div>
        ))}
        {people.length === 0 && (
          <div className="side-row" data-active="false">
            <span className="row-name">No people yet</span>
          </div>
        )}
      </div>
    </aside>
  );
}
