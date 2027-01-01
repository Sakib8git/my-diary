"use client";

import { useMotionValueEvent, type MotionValue } from "framer-motion";
import { memo, useCallback, useLayoutEffect, useRef, useState } from "react";
import { PAGE_H, PAGE_W, TONES } from "@/lib/diary/constants";
import { useDiary } from "@/store/diary";
import { leafPose, shade, STRIPS, STRIPS_SMALL } from "./geometry";
import { StaticFace } from "./PageFace";

interface Props {
  progress: MotionValue<number>;
  front: number;
  /** null shows bare paper, for the single-page view. */
  back: number | null;
  scale: number;
}

/** Bare paper, seen for a moment at a steep angle: a plain tone is enough and costs nothing. */
const BlankBack = () => {
  const tone = useDiary((s) => s.prefs.tone);
  return <div className="page-face" style={{ backgroundColor: TONES[tone].value }} />;
};

/** A copied canvas comes out empty, so the strip's share of the ink is drawn into it. */
function sliceInk(source: HTMLCanvasElement, to: HTMLCanvasElement, from: number, width: number) {
  const density = source.width / PAGE_W;
  to.width = Math.max(1, Math.round(width * density));
  to.height = source.height;
  to.style.left = `${from}px`;
  to.style.width = `${width}px`;
  to.getContext("2d")!.drawImage(source, -Math.round(from * density), 0);
}

/**
 * The sheet in motion. Both sides are cut into strips that are posed every frame by writing
 * styles directly, so React does no work while the page is turning.
 */
export const TurnLeaf = memo(function TurnLeaf({ progress, front, back, scale }: Props) {
  const [count] = useState(() => (matchMedia("(pointer: coarse)").matches ? STRIPS_SMALL : STRIPS));
  const stripW = PAGE_W / count;
  const strips = useRef<(HTMLDivElement | null)[]>([]);
  const shades = useRef<HTMLElement[][]>([]);
  const leaf = useRef<HTMLDivElement>(null);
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
      const veils = shades.current[i];
      if (!veils) return;
      // Only transforms and opacity change while turning, so the browser can leave the work to
      // the graphics chip instead of painting every strip again on every frame.
      (["front", "back"] as const).forEach((face, f) => {
        const a = shade(before, face);
        const b = shade(after, face);
        veils[f * 3].style.opacity = a.dark.toFixed(3);
        veils[f * 3 + 1].style.opacity = b.dark.toFixed(3);
        veils[f * 3 + 2].style.opacity = ((a.light + b.light) / 2).toFixed(3);
      });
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

  // React draws each side once, in the first strip. The other strips take copies, which costs a
  // fraction of rendering the page again for every one of them.
  useLayoutEffect(() => {
    const root = leaf.current;
    if (!root) return;
    const stops = ["front", "back"].map((side) => {
      const [source, ...copies] = root.querySelectorAll<HTMLElement>(`[data-side=${side}]`);
      const copy = () => {
        for (const to of copies) {
          const page = source.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
          if (!page) continue;
          const from = Number(to.dataset.from);
          source.querySelectorAll("canvas").forEach((ink, n) => {
            sliceInk(ink, page.querySelectorAll("canvas")[n], from, stripW + 1);
          });
          to.replaceChildren(page);
        }
      };
      copy();
      // A photo or a page that arrives mid-turn is passed on to the copies too.
      const watch = new MutationObserver(copy);
      watch.observe(source, { childList: true, subtree: true, attributeFilter: ["src"] });
      return () => watch.disconnect();
    });
    return () => stops.forEach((stop) => stop());
  }, [stripW]);

  useLayoutEffect(() => pose(progress.get()), [pose, progress]);
  useMotionValueEvent(progress, "change", pose);

  return (
    <div className="leaf-stage" aria-hidden>
      <div ref={rightShadow} className="leaf-shadow right" />
      {back !== null && <div ref={leftShadow} className="leaf-shadow left" />}
      <div ref={leaf} className="leaf">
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
                shades.current[i] = el ? [...el.querySelectorAll<HTMLElement>("i")] : [];
              }}
              className="strip"
              style={{ width, height: PAGE_H }}
            >
              <div className={`strip-face front${edge}`}>
                <div className="strip-page" data-side="front" data-from={frontFrom} style={{ left: -frontFrom }}>
                  {i === 0 && <StaticFace page={front} side="right" scale={scale} />}
                </div>
                <i className="veil near" />
                <i className="veil far" />
                <i className="veil glow" />
              </div>
              <div className={`strip-face back${edge}`}>
                <div className="strip-page" data-side="back" data-from={backFrom} style={{ left: -backFrom }}>
                  {i === 0 &&
                    (back === null ? (
                      <BlankBack />
                    ) : (
                      <StaticFace page={back} side="left" scale={scale} />
                    ))}
                </div>
                <i className="veil near" />
                <i className="veil far" />
                <i className="veil glow" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
