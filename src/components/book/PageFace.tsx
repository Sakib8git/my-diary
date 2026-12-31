"use client";

import { memo, useRef, type MouseEvent } from "react";
import { BODY_BOTTOM, BODY_TOP, MARGIN_X, PAGE_H, PAGE_W, RULE } from "@/lib/diary/constants";
import type { EntryMeta, TextElement } from "@/lib/diary/types";
import { formatDate } from "@/lib/diary/util";
import {
  editPage,
  loadPage,
  newTextElement,
  startEntry,
  updateMeta,
  useDiary,
} from "@/store/diary";
import { useUi } from "@/store/ui";
import { DrawingLayer, StaticInk, inkDensity } from "../editor/DrawingLayer";
import { ImageBlock, Photo } from "../editor/ImageBlock";
import { RichText } from "../editor/RichText";
import { TextBlock, textStyle } from "../editor/TextBlock";
import { Endpaper } from "./Endpaper";
import { Paper, type Side } from "./Paper";

interface FaceProps {
  page: number;
  side: Side;
  scale: number;
}

function useEntry(page: number): EntryMeta | undefined {
  return useDiary((s) => s.entries[page - 1]);
}

const longDate = (key: string) =>
  formatDate(key, { day: "numeric", month: "long", year: "numeric" });
const weekday = (key: string) => formatDate(key, { weekday: "long" });

const Folio = ({ page }: { page: number }) => <div className="folio">{page}</div>;

function DateLine({ date }: { date: string }) {
  return (
    <>
      <span>{weekday(date)}</span>
      <span>{longDate(date)}</span>
    </>
  );
}

/** A page as a picture of itself, for the leaf in motion. `slice` limits the ink to a strip. */
export const StaticFace = memo(function StaticFace({
  page,
  side,
  scale,
  slice,
}: FaceProps & { slice?: { from: number; width: number } }) {
  const entry = useEntry(page);
  const content = useDiary((s) => (entry ? s.pages[entry.id]?.content : undefined));
  const paper = useDiary((s) => s.prefs.paper);
  const tone = useDiary((s) => s.prefs.tone);
  if (page === 0) return <Endpaper />;
  return (
    <div className="page-face">
      <Paper style={paper} tone={tone} side={side} />
      {entry && (
        <>
          <div className="date-line">
            <DateLine date={entry.date} />
          </div>
          <div className="title-line">{entry.title}</div>
        </>
      )}
      {content?.elements.map((el) =>
        el.type === "text" ? (
          <div key={el.id} className="absolute z-2" style={{ left: el.x, top: el.y, width: el.w }}>
            <div style={textStyle(el)}>
              <RichText doc={el.doc} />
            </div>
          </div>
        ) : (
          <div
            key={el.id}
            className="absolute z-1"
            style={{ left: el.x, top: el.y, width: el.w, height: el.h }}
          >
            <Photo element={el} />
          </div>
        ),
      )}
      {content && (
        <div className="ink-layer" style={{ zIndex: 3 }}>
          <StaticInk strokes={content.strokes} density={inkDensity(scale)} {...slice} />
        </div>
      )}
      {page > 0 && <Folio page={page} />}
    </div>
  );
});

function DateButton({ entry }: { entry: EntryMeta }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <button
      type="button"
      className="date-line date-button"
      title="Change the date of this page"
      onClick={() => {
        try {
          input.current?.showPicker();
        } catch {
          input.current?.focus();
        }
      }}
    >
      <DateLine date={entry.date} />
      <input
        ref={input}
        type="date"
        tabIndex={-1}
        aria-label="Date of this page"
        value={entry.date}
        className="absolute left-0 top-0 h-full w-24 opacity-0 pointer-events-none"
        onChange={(e) => {
          if (/^\d{4}-\d\d-\d\d$/.test(e.target.value)) updateMeta(entry.id, { date: e.target.value });
        }}
      />
    </button>
  );
}

function EntryPage({ entry, scale }: { entry: EntryMeta; scale: number }) {
  const state = useDiary((s) => s.pages[entry.id]);
  const surface = useRef<HTMLDivElement>(null);

  if (state?.status === "error") {
    return (
      <div className="page-note">
        <p>{state.error}</p>
        <button type="button" className="text-button" onClick={() => void loadPage(entry.id, true)}>
          Try again
        </button>
      </div>
    );
  }
  if (state?.status !== "ready") return <div className="page-note loading">Finding your page…</div>;

  /** Writing starts wherever the paper is touched, on the nearest line. */
  const onSurfaceClick = (e: MouseEvent) => {
    if (e.target !== surface.current) return;
    const ui = useUi.getState();
    if (ui.mode !== "write") return;
    const rect = surface.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * PAGE_W;
    const py = ((e.clientY - rect.top) / rect.height) * PAGE_H;
    if (py < BODY_TOP - RULE / 2) return;

    // A click just below a block, within its width, continues that block.
    for (const node of surface.current.querySelectorAll<HTMLElement>("[data-text-block]")) {
      const bottom = node.offsetTop + node.offsetHeight;
      const within = px >= node.offsetLeft - 20 && px <= node.offsetLeft + node.offsetWidth + 20;
      if (within && py >= node.offsetTop && py < bottom + RULE * 0.9) {
        ui.set({
          focus: { entryId: entry.id, elementId: node.dataset.textBlock!, caret: "end" },
        });
        return;
      }
    }
    const y = Math.min(
      BODY_TOP + Math.max(0, Math.floor((py - BODY_TOP) / RULE)) * RULE,
      BODY_BOTTOM - RULE,
    );
    const x = px < MARGIN_X + 60 ? MARGIN_X : Math.min(px, PAGE_W - 140);
    const blank = state.content.elements.find(
      (el): el is TextElement => el.type === "text" && el.doc.content?.length === 1 && !el.doc.content[0].content,
    );
    const el = newTextElement({ x, y, w: PAGE_W - MARGIN_X - x, ...(blank && { id: blank.id }) });
    editPage(entry.id, (c) => ({
      ...c,
      elements: [...c.elements.filter((other) => other.id !== el.id), el],
    }));
    ui.set({ focus: { entryId: entry.id, elementId: el.id, caret: "end" } });
  };

  return (
     
    <div ref={surface} className="absolute inset-0 cursor-text" onClick={onSurfaceClick}>
      <DateButton entry={entry} />
      <input
        className="title-line title-input"
        value={entry.title}
        maxLength={60}
        placeholder="Title"
        aria-label="Title of this page"
        onFocus={() => useDiary.setState({ activeId: entry.id })}
        onChange={(e) => updateMeta(entry.id, { title: e.target.value })}
      />
      {state.content.elements.map((el) =>
        el.type === "text" ? (
          <TextBlock key={el.id} entryId={entry.id} element={el} scale={scale} />
        ) : (
          <ImageBlock key={el.id} entryId={entry.id} element={el} scale={scale} />
        ),
      )}
      <DrawingLayer entryId={entry.id} strokes={state.content.strokes} scale={scale} />
    </div>
  );
}

/** A page lying flat, ready to be written on. */
export const LiveFace = memo(function LiveFace({ page, side, scale }: FaceProps) {
  const entry = useEntry(page);
  const next = useDiary((s) => page === s.entries.length + 1);
  const paper = useDiary((s) => s.prefs.paper);
  const tone = useDiary((s) => s.prefs.tone);
  if (page === 0) return <Endpaper />;
  return (
    <section className="page-face" aria-label={`Page ${page}`}>
      <Paper style={paper} tone={tone} side={side} />
      {entry ? (
        <EntryPage key={entry.id} entry={entry} scale={scale} />
      ) : (
        next && (
          <button type="button" className="fresh-page" onClick={() => startEntry()}>
            <span>Start writing on this page</span>
          </button>
        )
      )}
      <Folio page={page} />
    </section>
  );
});
