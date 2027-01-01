"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform, type AnimationPlaybackControls } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { COVERS, PAGE_W } from "@/lib/diary/constants";
import { goToPage, loadPage, useDiary } from "@/store/diary";
import { useUi } from "@/store/ui";
import { BOARD, COVER_H, COVER_W, CoverFace } from "./Cover";
import { LiveFace, StaticFace } from "./PageFace";
import { Ribbon } from "./Ribbon";
import { TurnLeaf } from "./TurnLeaf";

const EASE = [0.42, 0.02, 0.24, 1] as const;

interface Turn {
  from: number;
  to: number;
  dragged: boolean;
}

/** An opening is what lies flat at once: two facing pages, or one in the single view. */
const pagesOf = (opening: number, double: boolean) =>
  double ? [opening * 2, opening * 2 + 1] : [opening];
const openingOf = (page: number, double: boolean) =>
  double ? Math.floor(page / 2) : Math.max(1, page);

interface Props {
  scale: number;
  double: boolean;
  phase: "closed" | "open";
  onOpen: () => void;
}

/** The outer corners of a page, top and bottom. Click to turn it, or take hold and drag. */
function Corners({
  dir,
  inset,
  onGrab,
  onTurn,
}: {
  dir: 1 | -1;
  /** Distance from the outer edge of the book to the edge of the page. */
  inset: number;
  onGrab: (e: PointerEvent<HTMLButtonElement>, dir: 1 | -1) => void;
  onTurn: (dir: 1 | -1) => void;
}) {
  const side = dir === 1 ? "right" : "left";
  const name = dir === 1 ? "Next page" : "Previous page";
  return (["top", "bottom"] as const).map((edge) => (
    <button
      key={edge}
      type="button"
      className={`corner ${side} ${edge}`}
      style={{ [side]: inset, [edge]: BOARD }}
      title={`${name}: click or drag`}
      aria-label={name}
      // The same action twice would only slow keyboard and screen reader users down.
      aria-hidden={edge === "top"}
      tabIndex={edge === "top" ? -1 : undefined}
      onPointerDown={(e) => onGrab(e, dir)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTurn(dir)}
    />
  ));
}

export function Book({ scale, double, phase, onOpen }: Props) {
  const page = useDiary((s) => s.page);
  const count = useDiary((s) => s.entries.length);
  const entries = useDiary((s) => s.entries);
  const prefs = useDiary((s) => s.prefs);
  const name = useDiary((s) => (s.backend?.kind === "local" ? undefined : s.profile?.displayName));
  const awaitingFocus = useUi((s) => s.focus !== null);
  const still = useReducedMotion();

  const target = openingOf(page, double);
  const last = openingOf(count + 1, double);
  const [shown, setShown] = useState(target);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [turns, setTurns] = useState(0);
  const [settled, setSettled] = useState(phase);
  const progress = useMotionValue(0);
  const coverAngle = useMotionValue(phase === "open" ? -180 : 0);
  /** How far the cover lies over the desk on the left: nothing until it is past upright. */
  const coverReach = useTransform(coverAngle, (a) => Math.max(0, -Math.cos((a * Math.PI) / 180)));
  const playing = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<{ id: number; x: number; moved: boolean; dir: 1 | -1 } | null>(null);
  const touch = useRef<{ id: number; x: number; y: number; at: number } | null>(null);

  const open = phase === "open" && settled === "open";
  // A page requested by a button, a key, the ribbon or the contents list.
  if (open && !turn && target !== shown) setTurn({ from: shown, to: target, dragged: false });
  // While the covers are closed the book can fall open anywhere.
  if (settled === "closed" && target !== shown) setShown(target);

  const finish = useCallback((to: number) => {
    playing.current = null;
    setShown(to);
    setTurn(null);
    setTurns((n) => n + 1);
  }, []);

  const quick = awaitingFocus && Math.abs(target - shown) <= 1;
  const duration = still ? 0.01 : quick ? 0.75 : double ? 1.15 : 0.85;

  useLayoutEffect(() => {
    if (!turn || turn.dragged) return;
    const forward = turn.to > turn.from;
    const focused = document.activeElement as HTMLElement | null;
    if (focused?.closest(".page-face")) focused.blur();
    progress.set(forward ? 0 : 1);
    // The clock starts once the leaf is on screen. Started any sooner, a slow phone would spend
    // the first part of the turn preparing the leaf and then jump into the middle of it.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        playing.current = animate(progress, forward ? 1 : 0, {
          duration,
          ease: EASE,
          onComplete: () => finish(turn.to),
        });
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      playing.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the pace is fixed once a page starts turning
  }, [turn, progress, finish]);

  useEffect(() => {
    const swing = animate(coverAngle, phase === "open" ? -180 : 0, {
      duration: still ? 0 : 1.35,
      ease: [0.5, 0, 0.2, 1],
      onComplete: () => setSettled(phase),
    });
    return () => swing.stop();
  }, [phase, still, coverAngle]);

  // Hurry along if another turn has been asked for meanwhile.
  useEffect(() => {
    if (turn && !turn.dragged && target !== turn.to && playing.current) playing.current.speed = 2.6;
  }, [turn, target]);

  // Keep the neighbouring pages at hand so a turning leaf always has something on it.
  useEffect(() => {
    const [first] = pagesOf(target, double);
    for (let n = first - 3; n <= first + 5; n++) {
      const entry = entries[n - 1];
      if (entry) void loadPage(entry.id);
    }
  }, [target, double, entries]);

  const turnBy = useCallback(
    (dir: 1 | -1) => {
      const now = openingOf(useDiary.getState().page, double);
      const next = Math.min(last, Math.max(double ? 0 : 1, now + dir));
      if (next !== now) goToPage(double ? next * 2 + (next === 0 ? 0 : 1) : next);
    },
    [double, last],
  );

  /* Dragging a page by its corner. */
  const span = (double ? 2 : 1.15) * PAGE_W * scale;
  const cornerDown = (e: PointerEvent<HTMLButtonElement>, dir: 1 | -1) => {
    if (turn || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, moved: false, dir };
  };
  const lift = (dir: 1 | -1) => {
    (document.activeElement as HTMLElement | null)?.blur();
    progress.set(dir === 1 ? 0 : 1);
    setTurn({ from: shown, to: shown + dir, dragged: true });
  };
  const cornerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const moved = (d.x - e.clientX) * d.dir;
    if (!d.moved) {
      if (moved < 6) return;
      lift(d.dir);
      d.moved = true;
    }
    const p = Math.min(0.98, Math.max(0.02, moved / span));
    progress.set(d.dir === 1 ? p : 1 - p);
  };
  const cornerUp = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return turnBy(d.dir);
    const done = d.dir === 1 ? progress.get() : 1 - progress.get();
    const speed = -progress.getVelocity() * -d.dir;
    const complete = e.type !== "pointercancel" && (done > 0.3 || speed > 0.5);
    const to = shown + d.dir;
    const end = (d.dir === 1) === complete ? 1 : 0;
    playing.current = animate(progress, end, {
      duration: 0.25 + 0.6 * Math.abs(end - progress.get()),
      ease: "easeOut",
      onComplete: () => {
        if (complete) goToPage(double ? to * 2 + (to === 0 ? 0 : 1) : to);
        finish(complete ? to : shown);
      },
    });
  };

  /* Swiping anywhere on the paper with a finger. */
  const swipeDown = (e: PointerEvent) => {
    const t = e.target as Element;
    // Handles, photos and the drawing surface have their own use for a moving finger.
    const busy = t.closest(".block-tools, .photo, .ink-layer, .corner");
    if (e.pointerType !== "touch" || !e.isPrimary || !open || turn || busy || !t.closest(".page-slot")) {
      touch.current = null;
      return;
    }
    touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
  };
  const swipeMove = (e: PointerEvent<HTMLDivElement>) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) {
      if (drag.current) cornerMove(e);
      return;
    }
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.hypot(dx, dy) < 10) return;
    touch.current = null;
    // Up and down scrolls; a long press first means text is being selected.
    if (Math.abs(dx) < Math.abs(dy) * 1.4 || e.timeStamp - t.at > 450) return;
    const dir = dx < 0 ? 1 : -1;
    if (dir === 1 ? shown >= last : shown <= (double ? 0 : 1)) return;
    // The page under the finger is about to be replaced by the turning leaf, so the gesture
    // has to belong to something that stays.
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, moved: true, dir };
    lift(dir);
  };
  const swipeUp = (e: PointerEvent) => {
    touch.current = null;
    cornerUp(e);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target instanceof HTMLElement ? e.target : document.body;
      if (t.isContentEditable || t.closest("input, textarea, select, [role=dialog], [role=radiogroup]")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") turnBy(1);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") turnBy(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, turnBy]);

  /* What lies flat, and what is on the leaf in the air. */
  const lower = turn ? Math.min(turn.from, turn.to) : shown;
  const upper = turn ? Math.max(turn.from, turn.to) : shown;
  const leftPage = lower * 2;
  const rightPage = double ? upper * 2 + 1 : upper;
  const leafFront = double ? lower * 2 + 1 : lower;
  const leafBack = double ? upper * 2 : null;
  const live = open && !turn;
  const Face = live ? LiveFace : StaticFace;

  const progressThrough = last > 0 ? Math.min(1, (turn ? turn.to : shown) / (last + 1)) : 0;
  const leather = { backgroundColor: COVERS[prefs.cover].base };
  const spineX = double ? COVER_W : BOARD;
  const fullW = double ? COVER_W * 2 : COVER_W + BOARD;
  const closed = phase === "closed";
  const canPrev = open && shown > (double ? 0 : 1);
  const canNext = open && shown < last;
  const visible = pagesOf(turn ? turn.to : shown, double);

  const leftHalf = (interactive: boolean) => {
    const F = interactive ? Face : StaticFace;
    return (
      <>
        <div className="board leather" style={{ ...leather, left: 0, width: COVER_W, borderRadius: "11px 3px 3px 11px" }} />
        {leftPage > 0 && (
          <div className="page-stack left" style={{ width: 2 + progressThrough * 9, left: BOARD - (2 + progressThrough * 9) + 1 }} />
        )}
        <div className="page-slot" style={{ left: BOARD, top: BOARD }}>
          <F page={leftPage} side="left" scale={scale} />
        </div>
      </>
    );
  };

  return (
    <div
      className="book-scene"
      style={{ width: fullW * scale, height: COVER_H * scale }}
      onPointerDownCapture={swipeDown}
      onPointerMove={swipeMove}
      onPointerUp={swipeUp}
      onPointerCancel={swipeUp}
    >
      <div style={{ width: fullW, height: COVER_H, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <motion.div
          className="book"
          style={{ width: fullW, height: COVER_H }}
          initial={false}
          animate={{ x: closed && double ? -COVER_W / 2 : 0 }}
          transition={{ duration: still ? 0 : 1.35, ease: [0.5, 0, 0.2, 1] }}
        >
          <div className="book-shadow" style={{ left: double ? COVER_W : 0, right: 0 }} />
          {double && (
            <motion.div className="book-shadow under-cover" style={{ right: COVER_W, left: 0, scaleX: coverReach }} />
          )}

          <div
            className="board leather"
            style={{ ...leather, left: double ? COVER_W : 0, right: 0, borderRadius: double ? "3px 11px 11px 3px" : "7px 11px 11px 7px" }}
          />
          <div className="page-stack right" style={{ width: 2 + (1 - progressThrough) * 9, left: spineX + PAGE_W - 1 }} />
          <div className="page-slot" style={{ left: spineX, top: BOARD }}>
            <Face page={rightPage} side="right" scale={scale} />
          </div>
          {double && settled === "open" && phase === "open" && leftHalf(true)}

          <div className="absolute" style={{ left: 0, top: BOARD, width: 0, height: 0, zIndex: 20 }}>
            <Ribbon x={double ? spineX : BOARD + 22} visible={visible} turnKey={turns} closed={double && !(settled === "open" && phase === "open")} shut={closed} onOpen={settled === "closed" ? onOpen : undefined} />
          </div>

          {turn && (
            <div className="absolute" style={{ left: spineX, top: BOARD, zIndex: 30 }}>
              <TurnLeaf key={`${lower}-${upper}`} progress={progress} front={leafFront} back={leafBack} scale={scale} />
            </div>
          )}

          {!(settled === "open" && phase === "open") && (
            <div className="cover-stage" style={{ left: double ? COVER_W : 0 }}>
              <motion.div className="cover-leaf" style={{ rotateY: coverAngle }}>
                <div className="cover-side" style={{ width: double ? COVER_W : COVER_W + BOARD }}>
                  <CoverFace title={prefs.title} color={prefs.cover} name={name} />
                </div>
                <div className="cover-side cover-back" style={{ width: COVER_W }}>
                  {double ? leftHalf(false) : <div className="board leather" style={{ ...leather, inset: 0 }} />}
                </div>
              </motion.div>
              {closed && settled === "closed" && (
                <button type="button" className="cover-open" onClick={onOpen} aria-label={`Open ${prefs.title}`} />
              )}
            </div>
          )}

          {canPrev && <Corners dir={-1} inset={BOARD} onGrab={cornerDown} onTurn={turnBy} />}
          {canNext && (
            <Corners dir={1} inset={fullW - spineX - PAGE_W} onGrab={cornerDown} onTurn={turnBy} />
          )}
        </motion.div>
      </div>
    </div>
  );
}
