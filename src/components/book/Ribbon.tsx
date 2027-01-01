"use client";

import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import { PAGE_H, RIBBONS } from "@/lib/diary/constants";
import type { RibbonColor } from "@/lib/diary/types";
import { goToEntry, setPrefs, useDiary } from "@/store/diary";
import { useUi } from "@/store/ui";

const W = 21;
const TAIL = 50;

export function toggleBookmark(entryId: string | null) {
  const { prefs } = useDiary.getState();
  if (!entryId) {
    useUi.getState().notify("Write something on this page first, then mark it.");
    return;
  }
  setPrefs({ bookmark: prefs.bookmark === entryId ? null : entryId });
}

/**
 * The ribbon lies down the gutter of the bookmarked page. Anywhere else it disappears between
 * the pages, leaving its head at the spine and its tail hanging out below.
 */
export function Ribbon({
  x,
  visible,
  turnKey,
  closed,
  shut,
  onOpen,
}: {
  x: number;
  visible: number[];
  turnKey: number;
  /** Tucks the ribbon inside the spine of the closed book. */
  closed: boolean;
  /** The cover is closed, so the ribbon opens the book at its page. */
  shut: boolean;
  onOpen?: () => void;
}) {
  const color: RibbonColor = useDiary((s) => s.prefs.ribbon);
  const bookmark = useDiary((s) => s.prefs.bookmark);
  const marked = useDiary((s) => s.entries.findIndex((e) => e.id === s.prefs.bookmark) + 1);
  const activeId = useDiary((s) => s.activeId);
  const sway = useAnimationControls();
  const still = useReducedMotion();
  const { base, dark, light } = RIBBONS[color];

  const has = Boolean(bookmark) && marked > 0;
  const here = has && visible.includes(marked);
  const side = !has || here ? 0 : marked < visible[0] ? -1 : 1;

  useEffect(() => {
    if (still) return;
    void sway.start({
      rotate: [0, 7, -4.5, 2.4, -1, 0],
      transition: { duration: 1.7, ease: "easeOut" },
    });
  }, [turnKey, here, sway, still]);

  const label = shut ? (has ? `Open at page ${marked}` : "Open the diary") : here ? "Lift the ribbon off this page" : has ? `Go to page ${marked}` : "Mark this page";
  const onClick = () => {
    if (shut) {
      // Mid-swing the cover is left to finish closing first.
      if (!onOpen) return;
      if (has) goToEntry(bookmark!);
      onOpen();
      return;
    }
    if (has && !here) goToEntry(bookmark!);
    else if (here) toggleBookmark(bookmark);
    else {
      const { entries } = useDiary.getState();
      const shown = visible.map((p) => entries[p - 1]?.id).filter(Boolean);
      toggleBookmark(activeId && shown.includes(activeId) ? activeId : (shown.at(-1) ?? null));
    }
  };

  const satin = `linear-gradient(90deg, ${dark} 0%, ${base} 16%, ${light} 38%, ${base} 58%, ${base} 80%, ${dark} 100%)`;
  const cloth = { backgroundImage: `var(--weave), ${satin}` };

  return (
    <motion.button
      type="button"
      className="ribbon group"
      style={{ left: x - W / 2, width: W, height: PAGE_H + TAIL + 8 }}
      animate={{ x: closed ? 52 : side * 9 }}
      transition={{ type: "spring", stiffness: 120, damping: 16 }}
      onClick={onClick}
      aria-label={label}
      aria-pressed={shut ? undefined : here}
    >
      <span className="ribbon-head" style={cloth} />
      <motion.span
        className="ribbon-body"
        style={{ ...cloth, transformOrigin: "50% 0%" }}
        initial={false}
        animate={{ scaleY: here ? 1 : 0, opacity: here ? 1 : 0 }}
        transition={{ duration: still ? 0 : 0.6, ease: [0.3, 0.7, 0.2, 1] }}
      />
      <motion.span
        className="ribbon-tail"
        style={{ height: TAIL, transformOrigin: "50% 0%" }}
        animate={sway}
        whileHover={{ rotate: -6 }}
      >
        <span className="ribbon-cloth" style={cloth} />
      </motion.span>
      <span className={`ribbon-label ${shut && closed ? "on-left" : ""}`}>{label}</span>
    </motion.button>
  );
}
