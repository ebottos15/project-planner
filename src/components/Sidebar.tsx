"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { todayYmd } from "@/lib/date";
import { DatePicker } from "./DatePicker";
import type {
  CreateSubprojectInput,
  Person,
  Project,
  Subproject,
  UpdateProjectInput,
} from "@/lib/types";
import {
  DEFAULT_PROJECT_ICON,
  PROJECT_ICON_NAMES,
  PROJECT_ICONS,
  PROJECT_PALETTE,
  deriveShades,
  isHexColor,
  personInitials,
  projectIcon,
} from "@/lib/ui";

interface Props {
  projects: Project[];
  subprojects: Subproject[];
  people: Person[];
  hiddenProjectIds: Set<string>;
  hiddenSubprojectIds: Set<string>;
  onToggleProject: (id: string) => void;
  onToggleSubproject: (id: string) => void;
  onCreateProject: (name: string, color: string, icon: string) => void;
  onUpdateProject: (id: string, patch: UpdateProjectInput) => void;
  onDeleteProject: (id: string) => void;
  onCreateSubproject: (input: CreateSubprojectInput) => void;
  onOpenPeople: () => void;
}

export function Sidebar({
  projects,
  subprojects,
  people,
  hiddenProjectIds,
  hiddenSubprojectIds,
  onToggleProject,
  onToggleSubproject,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onCreateSubproject,
  onOpenPeople,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);

  const active = projects.filter((p) => !p.archived);

  const toggleExpand = (id: string) =>
    setExpanded((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">P</div>
        <div className="brand-name">Planner</div>
      </div>

      <div className="side-section">
        <div className="side-heading">
          <span>Projects</span>
          <button
            data-testid="project-create-button"
            onClick={() => setAdding((v) => !v)}
            title="New project"
          >
            + New
          </button>
        </div>

        {adding && (
          <ProjectForm
            onSubmit={(name, color, icon) => {
              onCreateProject(name, color, icon);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        )}

        {active.map((p) => {
          const isActive = !hiddenProjectIds.has(p.id);
          const isOpen = expanded.has(p.id);
          const Pi = projectIcon(p.icon);
          const subs = subprojects
            .filter((s) => s.projectId === p.id)
            .sort((a, b) => a.order - b.order);
          return (
            <div key={p.id} className="project-group">
              <div className="project-row">
                <button
                  className="expand-btn"
                  data-testid="project-expand"
                  data-project-name={p.name}
                  data-open={isOpen ? "true" : "false"}
                  onClick={() => toggleExpand(p.id)}
                  aria-label={`Expand ${p.name}`}
                >
                  <ChevronRight
                    size={14}
                    style={{
                      transform: isOpen ? "rotate(90deg)" : "none",
                      transition: "transform 0.12s",
                    }}
                  />
                </button>
                <button
                  className="side-row project-filter-row"
                  data-testid="project-filter"
                  data-project-name={p.name}
                  data-active={isActive ? "true" : "false"}
                  onClick={() => onToggleProject(p.id)}
                >
                  <span className="proj-icon" style={{ color: p.color }}>
                    <Pi size={15} strokeWidth={2.25} />
                  </span>
                  <span className="row-name">{p.name}</span>
                  <span className="dot" style={{ background: p.color }} />
                </button>
                <button
                  className="expand-btn"
                  data-testid="project-edit"
                  data-project-name={p.name}
                  onClick={() =>
                    setEditingId((cur) => (cur === p.id ? null : p.id))
                  }
                  aria-label={`Edit ${p.name}`}
                  title="Edit project"
                >
                  ⋯
                </button>
              </div>

              {editingId === p.id && (
                <ProjectEditor
                  project={p}
                  onSave={(patch) => {
                    onUpdateProject(p.id, patch);
                    setEditingId(null);
                  }}
                  onDelete={() => {
                    onDeleteProject(p.id);
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              )}

              {isOpen && (
                <div className="subproject-list">
                  {subs.map((s) => {
                    const sActive = !hiddenSubprojectIds.has(s.id);
                    return (
                      <button
                        key={s.id}
                        className="side-row subproject-filter-row"
                        data-testid="subproject-filter"
                        data-subproject-name={s.name}
                        data-active={sActive ? "true" : "false"}
                        onClick={() => onToggleSubproject(s.id)}
                      >
                        <span
                          className="dot"
                          style={{ background: s.shade ?? p.color }}
                        />
                        <span className="row-name">{s.name}</span>
                      </button>
                    );
                  })}
                  {addingSubFor === p.id ? (
                    <SubprojectForm
                      project={p}
                      usedShades={subs
                        .map((s) => s.shade)
                        .filter((x): x is string => !!x)}
                      order={subs.length}
                      onSubmit={(input) => {
                        onCreateSubproject(input);
                        setAddingSubFor(null);
                      }}
                      onCancel={() => setAddingSubFor(null)}
                    />
                  ) : (
                    <button
                      className="ghost-btn sub-add"
                      data-testid="subproject-add-button"
                      data-project-name={p.name}
                      onClick={() => setAddingSubFor(p.id)}
                    >
                      + Subproject
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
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
            <span className="avatar">{personInitials(p.name, p.initials)}</span>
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

/* ---------------------------------------------------------- project create form */

function ProjectForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (name: string, color: string, icon: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(PROJECT_PALETTE[0]);
  const [icon, setIcon] = useState(DEFAULT_PROJECT_ICON);

  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onSubmit(n, color, icon);
  };

  return (
    <div className="new-project-form">
      <input
        type="text"
        data-testid="project-name-input"
        placeholder="Project name"
        value={name}
        autoFocus
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") onCancel();
        }}
      />
      <IconPicker value={icon} onChange={setIcon} />
      <ColorControl value={color} onChange={setColor} />
      <div className="new-project-row">
        <button
          className="create-btn"
          style={{ flex: 1 }}
          data-testid="project-create-submit"
          onClick={submit}
        >
          Add project
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- project editor */

function ProjectEditor({
  project,
  onSave,
  onDelete,
  onCancel,
}: {
  project: Project;
  onSave: (patch: UpdateProjectInput) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(project.name);
  const [color, setColor] = useState(project.color);
  const [icon, setIcon] = useState(project.icon ?? DEFAULT_PROJECT_ICON);

  const save = () => {
    const n = name.trim();
    onSave({ name: n || project.name, color, icon });
  };

  return (
    <div className="new-project-form project-editor">
      <input
        type="text"
        data-testid="project-name-input"
        placeholder="Project name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") onCancel();
        }}
      />
      <IconPicker value={icon} onChange={setIcon} />
      <ColorControl value={color} onChange={setColor} />
      <div className="new-project-row">
        <button className="create-btn" style={{ flex: 1 }} onClick={save}>
          Save
        </button>
        <button
          className="danger-btn"
          onClick={() => onSave({ archived: true })}
          title="Archive"
        >
          Archive
        </button>
        <button className="danger-btn" onClick={onDelete}>
          Delete
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- shared controls */

function IconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (icon: string) => void;
}) {
  return (
    <div className="icon-grid">
      {PROJECT_ICON_NAMES.map((nm) => {
        const Ic = PROJECT_ICONS[nm];
        return (
          <button
            key={nm}
            className="icon-option"
            data-testid="project-icon-option"
            data-icon-name={nm}
            data-selected={nm === value ? "true" : "false"}
            onClick={() => onChange(nm)}
            aria-label={nm}
            title={nm}
          >
            <Ic size={15} strokeWidth={2.25} />
          </button>
        );
      })}
    </div>
  );
}

function ColorControl({
  value,
  onChange,
}: {
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="color-control">
      <div className="color-swatches">
        {PROJECT_PALETTE.map((c) => (
          <button
            key={c}
            className="color-swatch"
            data-testid="project-color-swatch"
            data-color={c}
            style={{ background: c }}
            data-selected={c.toLowerCase() === value.toLowerCase() ? "true" : "false"}
            onClick={() => onChange(c)}
            aria-label={`color ${c}`}
          />
        ))}
      </div>
      <input
        type="color"
        className="color-hex"
        data-testid="project-color-hex"
        value={isHexColor(value) ? value : "#8b5cf6"}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Custom colour"
      />
    </div>
  );
}

/* ---------------------------------------------------------- subproject add form */

function SubprojectForm({
  project,
  usedShades,
  order,
  onSubmit,
  onCancel,
}: {
  project: Project;
  usedShades: string[];
  order: number;
  onSubmit: (input: CreateSubprojectInput) => void;
  onCancel: () => void;
}) {
  const shades = deriveShades(project.color, 6);
  const used = new Set(usedShades.map((s) => s.toLowerCase()));
  const firstFree = shades.find((s) => !used.has(s.toLowerCase())) ?? shades[0];

  const today = todayYmd();
  const [name, setName] = useState("");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [shade, setShade] = useState(firstFree);

  const submit = () => {
    const n = name.trim();
    if (!n) return;
    const s = start;
    const e = end < start ? start : end;
    onSubmit({
      projectId: project.id,
      name: n,
      startDate: s,
      endDate: e,
      shade,
      order,
    });
  };

  return (
    <div className="new-project-form subproject-form">
      <input
        type="text"
        data-testid="subproject-name-input"
        placeholder="Subproject name"
        value={name}
        autoFocus
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") onCancel();
        }}
      />
      <div className="sub-date-row">
        <label className="sub-date-field">
          <span>Start</span>
          <DatePicker
            value={start}
            onChange={setStart}
            compact
            align="right"
            testid="subproject-start-input"
          />
        </label>
        <label className="sub-date-field">
          <span>End</span>
          <DatePicker
            value={end}
            onChange={setEnd}
            min={start}
            compact
            align="right"
            testid="subproject-end-input"
          />
        </label>
      </div>
      <div className="color-swatches">
        {shades.map((c) => (
          <button
            key={c}
            className="color-swatch"
            data-testid="subproject-shade-option"
            data-color={c}
            data-used={used.has(c.toLowerCase()) ? "true" : "false"}
            style={{ background: c }}
            data-selected={c.toLowerCase() === shade.toLowerCase() ? "true" : "false"}
            onClick={() => setShade(c)}
            aria-label={`shade ${c}`}
          />
        ))}
      </div>
      <div className="new-project-row">
        <button
          className="create-btn"
          style={{ flex: 1 }}
          data-testid="subproject-create-submit"
          onClick={submit}
        >
          Add subproject
        </button>
      </div>
    </div>
  );
}
