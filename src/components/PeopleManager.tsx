"use client";

import { useState } from "react";
import type { Person } from "@/lib/types";
import { personInitials } from "@/lib/ui";

interface Props {
  people: Person[];
  onAdd: (name: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function PeopleManager({ people, onAdd, onDelete, onClose }: Props) {
  const [name, setName] = useState("");

  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onAdd(n);
    setName("");
  };

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div
        className="modal"
        data-testid="people-manager"
        role="dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>People</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="modal-body">
          {people.map((p) => (
            <div key={p.id} className="person-row">
              <span className="avatar">
                {personInitials(p.name, p.initials)}
              </span>
              <span className="pr-name">{p.name}</span>
              {p.role && <span className="pr-role">{p.role}</span>}
              <button
                className="pr-del"
                onClick={() => onDelete(p.id)}
                aria-label={`Delete ${p.name}`}
              >
                ✕
              </button>
            </div>
          ))}
          {people.length === 0 && (
            <div className="pr-role">No people yet. Add one below.</div>
          )}
        </div>

        <div className="add-person">
          <input
            data-testid="add-person-name"
            placeholder="New person name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
          <button data-testid="add-person-submit" onClick={submit}>
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
