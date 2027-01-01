"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createLocalBackend } from "@/lib/backend/local";
import { FONT_IDS, FONTS } from "@/lib/diary/constants";
import type { FontId, UserProfile } from "@/lib/diary/types";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import {
  closeSession,
  goToPage,
  openSession,
  redo,
  setPrefs,
  settleEntries,
  startEntry,
  undo,
  useDiary,
} from "@/store/diary";
import { useUi } from "@/store/ui";
import { AssistPanel } from "./assist/AssistPanel";
import { Helpers } from "./assist/Helpers";
import { Book } from "./book/Book";
import { BOARD, COVER_H, COVER_W } from "./book/Cover";
import { toggleBookmark } from "./book/Ribbon";
import { BookmarkIcon, CoverIcon, LeftIcon, ListIcon, PlusIcon, RightIcon } from "./ui/icons";
import { EntriesPanel } from "./ui/EntriesPanel";
import { Overlays } from "./ui/Overlays";
import { SaveStatus } from "./ui/SaveStatus";
import { CoverFields, SettingsPanel } from "./ui/SettingsPanel";
import { Toolbar } from "./ui/Toolbar";

const RIBBON_ROOM = 46;

/** Picks one page or two, and the size that fits. */
function useBookSize(view: "auto" | "single") {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  if (!box) return { ref, size: null };
  const double = view === "auto" && box.w >= 740 && box.w > box.h * 1.05;
  const width = double ? COVER_W * 2 : COVER_W + BOARD;
  const byWidth = (box.w - (box.w < 640 ? 12 : 48)) / width;
  const byHeight = (box.h - 14) / (COVER_H + RIBBON_ROOM);
  // Very short windows scroll rather than shrink the page beyond reading.
  const scale = Math.min(byWidth, Math.max(byHeight, 0.6), 1.3);
  return { ref, size: { double, scale, scrolls: scale > byHeight + 0.001 } };
}

export function DiaryRoom({ profile }: { profile: UserProfile }) {
  const [phase, setPhase] = useState<"closed" | "open">("closed");
  const ready = useDiary((s) => s.ready);
  const error = useDiary((s) => s.error);
  const prefs = useDiary((s) => s.prefs);
  const entries = useDiary((s) => s.entries);
  const page = useDiary((s) => s.page);
  const activeId = useDiary((s) => s.activeId);
  const panel = useUi((s) => s.panel);
  const [attempt, setAttempt] = useState(0);
  const { ref, size } = useBookSize(prefs.view);

  useEffect(() => {
    let live = true;
    void (async () => {
      const backend = isFirebaseConfigured
        ? (await import("@/lib/firebase/backend")).createFirebaseBackend()
        : createLocalBackend();
      if (live) await openSession(profile, backend);
    })();
    return () => {
      live = false;
      closeSession();
    };
  }, [profile, attempt]);

  useEffect(() => {
    // Handwriting is fetched before it is needed, so ink never flashes in another hand. The
    // faces not in use wait until the diary has opened, to keep slow connections free for it.
    if (!ready) return;
    const root = getComputedStyle(document.documentElement);
    const bangla = useDiary.getState().entries.some((e) => /[\u0980-\u09ff]/.test(e.title + e.text));
    const load = (faces: FontId[]) => {
      for (const f of faces) {
        for (const [css, sample] of [[FONTS[f].css, "a"], [FONTS[f].bangla, "আ"]]) {
          if (sample === "আ" && !bangla) continue;
          const family = root.getPropertyValue(css.slice(4, -1));
          if (family) void document.fonts.load(`300 20px ${family.split(",")[0]}`, sample).catch(() => {});
        }
      }
    };
    load([useDiary.getState().prefs.pen.font]);
    const later = setTimeout(() => load(FONT_IDS), 4000);
    return () => clearTimeout(later);
  }, [ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !(e.ctrlKey || e.metaKey)) return;
      const t = e.target instanceof HTMLElement ? e.target : document.body;
      if (t.closest("input, textarea, [contenteditable=true]")) return;
      const id = useDiary.getState().activeId;
      const key = e.key.toLowerCase();
      if (!id || (key !== "z" && key !== "y")) return;
      e.preventDefault();
      (key === "y" || e.shiftKey ? redo : undo)(id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const double = size?.double ?? false;
  const first = double ? Math.floor(page / 2) * 2 : page;
  const shown = (double ? [first, first + 1] : [first]).filter((n) => n > 0);
  const visible = shown.map((n) => entries[n - 1]?.id).filter(Boolean);
  const activeEntry = activeId && visible.includes(activeId) ? activeId : (visible.at(-1) ?? null);
  const step = double ? 2 : 1;
  const canPrev = double ? first > 0 : page > 1;
  const canNext = (double ? first + 1 : page) < entries.length + 1;
  const turnTo = (n: number) => goToPage(double && n <= 0 ? 1 : n);

  const open = phase === "open";
  const setUi = useUi.getState().set;

  if (error) {
    return (
      <div className="waiting">
        <p>{error}</p>
        <button type="button" className="primary-button mx-auto mt-4" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="room">
      <header className={`topbar ${open ? "" : "is-quiet"}`}>
        <div className="flex items-center gap-1">
          <button type="button" className="tool light" aria-label="Pages" title="Pages, dates and search" disabled={!open} onClick={() => {
            settleEntries();
            setUi({ panel: "entries" });
          }}>
            <ListIcon />
          </button>
          <button type="button" className="tool light" aria-label="New page for today" title="New page for today" disabled={!open} onClick={() => startEntry()}>
            <PlusIcon />
          </button>
        </div>
        <button type="button" className="topbar-title" aria-label="Close the diary" title="Close the diary" disabled={!open} onClick={() => {
          setUi({ editor: null, selected: null, mode: "write" });
          (document.activeElement as HTMLElement | null)?.blur();
          setPhase("closed");
        }}>
          {open && (
            <>
              Close<span className="wide-only"> diary</span>
            </>
          )}
        </button>
        <div className="flex items-center gap-1">
          {ready && <SaveStatus />}
          <button
            type="button"
            className={`tool light ${prefs.bookmark && prefs.bookmark === activeEntry ? "is-on" : ""}`}
            aria-label="Bookmark this page"
            aria-pressed={Boolean(prefs.bookmark && prefs.bookmark === activeEntry)}
            title="Move the ribbon to this page"
            disabled={!open}
            onClick={() => toggleBookmark(activeEntry)}
          >
            <BookmarkIcon />
          </button>
          <button type="button" className="tool light" aria-label="Diary settings" title="Cover, paper and account" onClick={() => setUi({ panel: "settings" })}>
            <CoverIcon />
          </button>
        </div>
      </header>

      <div className={`tool-slot ${open ? "" : "is-quiet"}`} inert={!open}>
        {ready && <Toolbar visible={visible} />}
        {ready && open && <Helpers entryId={activeEntry} />}
      </div>

      <main ref={ref} className={`stage ${size?.scrolls ? "scrolls" : ""}`}>
        {!ready && <p className="waiting">Fetching your diary…</p>}
        {ready && size && (
          <>
            <Book key={size.double ? "double" : "single"} scale={size.scale} double={size.double} phase={phase} onOpen={() => {
              if (!prefs.personalised) setPrefs({ personalised: true });
              setPhase("open");
            }} />
            <AnimatePresence>
              {!open && (
                <motion.div
                  className={`cover-note ${prefs.personalised ? "" : "setup"}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: 0.5 } }}
                  exit={{ opacity: 0, transition: { duration: 0.2 } }}
                >
                  {prefs.personalised ? (
                    <span className="open-hint">Tap the cover to open</span>
                  ) : (
                    <>
                      <h1>Make it yours</h1>
                      <CoverFields />
                      <button type="button" className="primary-button w-full" onClick={() => {
                        setPrefs({ personalised: true });
                        setPhase("open");
                      }}>
                        Open my diary
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
        {open && (
          <>
            <button type="button" className="turn-button prev" aria-label="Previous page" title="Previous page" disabled={!canPrev} onClick={() => turnTo(first - step)}>
              <LeftIcon width={24} height={24} />
            </button>
            <button type="button" className="turn-button next" aria-label="Next page" title="Next page" disabled={!canNext} onClick={() => turnTo(first + step)}>
              <RightIcon width={24} height={24} />
            </button>
          </>
        )}
      </main>

      <AnimatePresence>
        {panel === "entries" && <EntriesPanel key="entries" />}
        {panel === "settings" && <SettingsPanel key="settings" />}
        {panel === "assist" && <AssistPanel key="assist" entryId={activeEntry} />}
      </AnimatePresence>
      <Overlays />
      <textarea id="keystroke-catcher" tabIndex={-1} aria-hidden className="keystroke-catcher" />
    </div>
  );
}
