"use client";

import { useEffect, useRef, useState } from "react";
import type {
  Project,
  Subproject,
  UpdateSubprojectInput,
} from "@/lib/types";
import { deriveShades, isTemp } from "@/lib/ui";

interface Props {
  subproject: Subproject;
  project: Project | undefined;
  onPatch: (id: string, patch: UpdateSubprojectInput) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function SubprojectPanel({
  subproject,
  project,
  onPatch,
  onDelete,
  onClose,
}: Props) {
  const [name, setName] = useState(subproject.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const textTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingText = useRef<UpdateSubprojectInput>({});
  const onPatchRef = useRef(onPatch);
  onPatchRef.current = onPatch;
  const temp = isTemp(subproject.id);
  const id = subproject.id;

  const shades = deriveShades(project?.color ?? "#8b5cf6", 6);

  const flushText = (sid: string) => {
    if (textTimer.current) {
      clearTimeout(textTimer.current);
      textTimer.current = null;
    }
    const patch = pendingText.current;
    pendingText.current = {};
    if (Object.keys(patch).length > 0) onPatchRef.current(sid, patch);
  };

  useEffect(() => {
    setName(subproject.name);
    setConfirmDelete(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    return () => flushText(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const debouncedText = (patch: UpdateSubprojectInput) => {
    pendingText.current = { ...pendingText.current, ...patch };
    if (textTimer.current) clearTimeout(textTimer.current);
    textTimer.current = setTimeout(() => flushText(id), 400);
  };

  const changeStart = (start: string) => {
    if (!start) return;
    const patch: UpdateSubprojectInput = { startDate: start };
    if (subproject.endDate < start) patch.endDate = start;
    onPatch(id, patch);
  };

  const changeEnd = (end: string) => {
    if (!end) return;
    const patch: UpdateSubprojectInput = { endDate: end };
    if (end < subproject.startDate) patch.startDate = end;
    onPatch(id, patch);
  };

  return (
    <>
      <div className="panel-scrim" onClick={onClose} />
      <div className="panel" data-testid="subproject-panel" role="dialog">
        <div className="panel-head">
          <h2>{temp ? "New subproject" : "Edit subproject"}</h2>
          <button
            className="icon-btn"
            data-testid="subproject-panel-close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="panel-body">
          <div className="field">
            <label htmlFor="sp-name">Name</label>
            <input
              id="sp-name"
              type="text"
              data-testid="subproject-panel-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                debouncedText({ name: e.target.value });
              }}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="sp-start">Start</label>
              <input
                id="sp-start"
                type="date"
                data-testid="subproject-panel-start"
                value={subproject.startDate}
                onChange={(e) => changeStart(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="sp-end">End</label>
              <input
                id="sp-end"
                type="date"
                data-testid="subproject-panel-end"
                value={subproject.endDate}
                min={subproject.startDate}
                onChange={(e) => changeEnd(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label>Shade</label>
            <div className="color-swatches">
              {shades.map((c) => (
                <button
                  key={c}
                  className="color-swatch"
                  data-testid="subproject-panel-shade-option"
                  data-color={c}
                  style={{ background: c }}
                  data-selected={
                    (subproject.shade ?? "").toLowerCase() === c.toLowerCase()
                      ? "true"
                      : "false"
                  }
                  onClick={() => onPatch(id, { shade: c })}
                  aria-label={`shade ${c}`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="panel-foot">
          {!confirmDelete ? (
            <button
              className="danger-btn"
              data-testid="subproject-panel-delete"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          ) : (
            <button
              className="danger-btn confirm"
              data-testid="subproject-panel-delete-confirm"
              onClick={() => onDelete(id)}
            >
              Confirm delete
            </button>
          )}
          {confirmDelete && (
            <button className="pill-btn" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          )}
          <span className="spacer" />
          <span className="pr-role">Saves automatically</span>
        </div>
      </div>
    </>
  );
}
