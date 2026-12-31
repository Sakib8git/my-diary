"use client";

import { useMotionValueEvent, type MotionValue } from "framer-motion";
import { memo, useCallback, useLayoutEffect, useRef, useState } from "react";
import { PAGE_H, PAGE_W } from "@/lib/diary/constants";
import { useDiary } from "@/store/diary";
import { leafPose, shade, STRIPS, STRIPS_SMALL } from "./geometry";
import { StaticFace } from "./PageFace";
import { Paper } from "./Paper";

interface Props {
  progress: MotionValue<number>;
  front: number;
  /** null shows bare paper, for the single-page view. */
  back: number | null;
  scale: number;
}

const BlankBack = () => {
  const paper = useDiary((s) => s.prefs.paper);
  const tone = useDiary((s) => s.prefs.tone);
  return (
    <div className="page-face">
      <Paper style={paper} tone={tone} side="left" />
    </div>
  );
};

/**
 * The sheet in motion. Both sides are cut into strips that are posed every frame by writing
 * styles directly, so React does no work while the page is turning.
 */
export const TurnLeaf = memo(function TurnLeaf({ progress, front, back, scale }: Props) {
  const [count] = useState(() => (matchMedia("(pointer: coarse)").matches ? STRIPS_SMALL : STRIPS));
  const stripW = PAGE_W / count;
  const strips = useRef<(HTMLDivElement | null)[]>([]);
  const rightShadow = useRef<HTMLDivElement>(null);
  const leftShadow = useRef<HTMLDivElement>(null);

  const pose = useCallback((p: number) => {
    const poses = leafPose(p, count);
    poses.forEach(({ x, z, angle }, i) => {
      const el = strips.current[i];
      if (!el) return;
      el.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${(-angle).toFixed(4)}rad)`;
      // Each strip blends from its own shade into its neighbour's, which hides the seams.
      const before = i > 0 ? (poses[i - 1].angle + angle) / 2 : angle;
      const after = i < count - 1 ? (poses[i + 1].angle + angle) / 2 : angle;
      for (const face of ["front", "back"] as const) {
        const a = shade(before, face);
        const b = shade(after, face);
        el.style.setProperty(`--${face}-dark-a`, a.dark.toFixed(3));
        el.style.setProperty(`--${face}-dark-b`, b.dark.toFixed(3));
        el.style.setProperty(`--${face}-light-a`, a.light.toFixed(3));
        el.style.setProperty(`--${face}-light-b`, b.light.toFixed(3));
      }
    });
    const tip = poses[count - 1];
    const reach = tip.x + Math.cos(tip.angle) * stripW;
    const height = Math.max(...poses.map((s) => s.z)) / PAGE_W;
    // The shadow spreads past the sheet and softens as the sheet rises.
    const right = Math.max(0, reach) + 26 + height * 190;
    const left = Math.max(0, -reach) + 22 + height * 190;
    const fade = Math.min(1, height * 3.2);
    if (rightShadow.current) {
      rightShadow.current.style.transform = `scaleX(${Math.min(1, right / PAGE_W).toFixed(3)})`;
      rightShadow.current.style.opacity = (fade * (1 - p * 0.75)).toFixed(3);
    }
    if (leftShadow.current) {
      leftShadow.current.style.transform = `scaleX(${Math.min(1, left / PAGE_W).toFixed(3)})`;
      leftShadow.current.style.opacity = (fade * (0.25 + p * 0.75)).toFixed(3);
    }
  }, [count, stripW]);

  useLayoutEffect(() => pose(progress.get()), [pose, progress]);
  useMotionValueEvent(progress, "change", pose);

  return (
    <div className="leaf-stage" aria-hidden>
      <div ref={rightShadow} className="leaf-shadow right" />
      {back !== null && <div ref={leftShadow} className="leaf-shadow left" />}
      <div className="leaf">
        {Array.from({ length: count }, (_, i) => {
          // Neighbours overlap by a pixel so no hairline shows between them.
          const width = stripW + (i < count - 1 ? 1 : 0);
          const frontFrom = i * stripW;
          const backFrom = PAGE_W - frontFrom - width;
          const edge = i === count - 1 ? " leaf-edge" : "";
          return (
            <div
              key={i}
              ref={(el) => {
                strips.current[i] = el;
              }}
              className="strip"
              style={{ width, height: PAGE_H }}
            >
              <div className={`strip-face front${edge}`}>
                <div className="strip-page" style={{ left: -frontFrom }}>
                  <StaticFace page={front} side="right" scale={scale} slice={{ from: frontFrom, width }} />
                </div>
                <i className="strip-shade" />
              </div>
              <div className={`strip-face back${edge}`}>
                <div className="strip-page" style={{ left: -backFrom }}>
                  {back === null ? (
                    <BlankBack />
                  ) : (
                    <StaticFace page={back} side="left" scale={scale} slice={{ from: backFrom, width }} />
                  )}
                </div>
                <i className="strip-shade" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
