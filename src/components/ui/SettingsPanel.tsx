"use client";

import { COVERS, PAPERS, RIBBONS, TONES } from "@/lib/diary/constants";
import type { CoverColor, PaperStyle, PaperTone, RibbonColor } from "@/lib/diary/types";
import { setPrefs, useDiary } from "@/store/diary";
import { useUi } from "@/store/ui";
import { useAuth } from "../auth/AuthProvider";
import { COVER_H, COVER_W, CoverFace } from "../book/Cover";
import { Paper } from "../book/Paper";
import { Drawer } from "./Drawer";

function Choice<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { id: T; label: string; color: string }[];
  value: T;
  onPick: (id: T) => void;
}) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`swatch large ${o.id === value ? "is-on" : ""}`}
            style={{ backgroundColor: o.color }}
            aria-label={o.label}
            aria-pressed={o.id === value}
            title={o.label}
            onClick={() => onPick(o.id)}
          />
        ))}
      </div>
    </fieldset>
  );
}

const list = <T extends string>(o: Record<T, { label: string }>, color: (id: T) => string) =>
  (Object.keys(o) as T[]).map((id) => ({ id, label: o[id].label, color: color(id) }));

export function CoverFields() {
  const { title, cover, ribbon } = useDiary((s) => s.prefs);
  return (
    <>
      <label className="field">
        <span>Title on the cover</span>
        <input
          type="text"
          className="text-field"
          value={title}
          maxLength={36}
          placeholder="My Diary"
          onChange={(e) => setPrefs({ title: e.target.value })}
        />
      </label>
      <Choice<CoverColor> label="Leather" options={list(COVERS, (id) => COVERS[id].base)} value={cover} onPick={(c) => setPrefs({ cover: c })} />
      <Choice<RibbonColor> label="Ribbon" options={list(RIBBONS, (id) => RIBBONS[id].base)} value={ribbon} onPick={(r) => setPrefs({ ribbon: r })} />
    </>
  );
}

export function SettingsPanel() {
  const { title, cover, paper, tone, view } = useDiary((s) => s.prefs);
  const profile = useDiary((s) => s.profile);
  const local = useDiary((s) => s.backend?.kind === "local");
  const { signOut } = useAuth();
  const k = 150 / COVER_W;
  return (
    <Drawer side="right" title="Your diary" onClose={() => useUi.getState().set({ panel: null })}>
      <div className="cover-preview" style={{ width: 150, height: COVER_H * k }}>
        <div style={{ width: COVER_W, height: COVER_H, transform: `scale(${k})`, transformOrigin: "0 0" }}>
          <CoverFace title={title} color={cover} />
        </div>
      </div>
      <CoverFields />
      <fieldset className="field">
        <legend>Paper</legend>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(PAPERS) as PaperStyle[]).map((id) => (
            <button
              key={id}
              type="button"
              className={`paper-option ${id === paper ? "is-on" : ""}`}
              aria-pressed={id === paper}
              onClick={() => setPrefs({ paper: id })}
            >
              <span className="paper-chip">
                <span className="paper-chip-page">
                  <Paper style={id} tone={tone} side="right" />
                </span>
              </span>
              {PAPERS[id]}
            </button>
          ))}
        </div>
      </fieldset>
      <Choice<PaperTone> label="Paper colour" options={list(TONES, (id) => TONES[id].value)} value={tone} onPick={(t) => setPrefs({ tone: t })} />
      <fieldset className="field">
        <legend>Layout</legend>
        <div className="segmented">
          {(
            [
              ["auto", "Two pages"],
              ["single", "One page"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} className={view === id ? "is-on" : ""} onClick={() => setPrefs({ view: id })}>
              {label}
            </button>
          ))}
        </div>
        <p className="hint">Narrow screens always show one page.</p>
      </fieldset>
      <div className="account">
        {local ? (
          <p className="hint">
            This diary is kept in this browser only. Clearing the browser’s data will erase it.
          </p>
        ) : (
          <p className="min-w-0">
            <span className="block truncate font-serif text-lg">{profile?.displayName}</span>
            <span className="hint block truncate">{profile?.email}</span>
          </p>
        )}
        <button type="button" className="text-button shrink-0" onClick={() => void signOut()}>
          {local ? "Leave" : "Sign out"}
        </button>
      </div>
    </Drawer>
  );
}
