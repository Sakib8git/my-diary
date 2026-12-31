"use client";

import { memo, useEffect, useLayoutEffect, useRef, type PointerEvent } from "react";
import { PAGE_H, PAGE_W } from "@/lib/diary/constants";
import { inkBitmap, paintAll, paintStroke } from "@/lib/diary/ink";
import type { Stroke } from "@/lib/diary/types";
import { newId } from "@/lib/diary/util";
import { addStroke, useDiary } from "@/store/diary";
import { useUi } from "@/store/ui";

/** Canvas pixels per page unit. */
export const inkDensity = (scale: number) =>
  Math.min(3, Math.max(1, Math.ceil(scale * (globalThis.devicePixelRatio || 1) * 4) / 4));

const canvasStyle = { width: PAGE_W, height: PAGE_H } as const;

export const StaticInk = memo(function StaticInk({
  strokes,
  density,
  from = 0,
  width = PAGE_W,
}: {
  strokes: Stroke[];
  density: number;
  /** Left edge and width of the slice to show, in page units. */
  from?: number;
  width?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = Math.max(1, Math.round(width * density));
    canvas.height = Math.round(PAGE_H * density);
    canvas.getContext("2d")!.drawImage(inkBitmap(strokes, density), -Math.round(from * density), 0);
  }, [strokes, density, from, width]);
  if (!strokes.length) return null;
  return (
    <canvas ref={ref} className="ink-canvas" style={{ left: from, width, height: PAGE_H }} />
  );
});

const ring = (d: number) => {
  const s = Math.min(120, Math.max(8, Math.round(d)));
  const r = s / 2 - 1;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${s}'><circle cx='${s / 2}' cy='${s / 2}' r='${r}' fill='rgba(255,255,255,.35)' stroke='#4a3b2e' stroke-width='1.2'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${s / 2} ${s / 2}, crosshair`;
};

export const DrawingLayer = memo(function DrawingLayer({
  entryId,
  strokes,
  scale,
}: {
  entryId: string;
  strokes: Stroke[];
  scale: number;
}) {
  const drawing = useUi((s) => s.mode === "draw");
  const tool = useUi((s) => s.tool);
  const size = useUi((s) => s.tools[s.tool].size);
  const base = useRef<HTMLCanvasElement>(null);
  const live = useRef<HTMLCanvasElement>(null);
  const stroke = useRef<Stroke | null>(null);
  const pointer = useRef<number | null>(null);
  const frame = useRef(0);
  const painted = useRef<{ strokes: Stroke[]; density: number }>({ strokes: [], density: 0 });
  /** Once a stylus has been seen, touches are treated as a resting palm. */
  const stylus = useRef(false);
  const density = inkDensity(scale);

  useLayoutEffect(() => {
    const canvas = base.current;
    if (!canvas) return;
    const was = painted.current;
    const added = strokes.length - was.strokes.length;
    if (
      was.density === density &&
      added === 1 &&
      was.strokes.every((s, i) => s === strokes[i])
    ) {
      paintStroke(canvas.getContext("2d")!, strokes[strokes.length - 1]);
    } else if (was.density !== density || was.strokes !== strokes) {
      paintAll(canvas, strokes, density);
    }
    painted.current = { strokes, density };
    const top = live.current!;
    if (top.width !== canvas.width || top.height !== canvas.height) {
      top.width = canvas.width;
      top.height = canvas.height;
    } else if (!stroke.current) {
      top.getContext("2d")!.clearRect(0, 0, top.width, top.height);
    }
    // The eraser hides the finished drawing while it previews its own result.
    if (!stroke.current) canvas.style.visibility = "visible";
  }, [strokes, density]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const preview = () => {
    const s = stroke.current;
    const top = live.current;
    if (!s || !top) return;
    const ctx = top.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, top.width, top.height);
    if (s.tool === "eraser") {
      ctx.drawImage(base.current!, 0, 0);
      base.current!.style.visibility = "hidden";
    }
    ctx.setTransform(density, 0, 0, density, 0, 0);
    paintStroke(ctx, s, true);
  };

  const addPoints = (e: PointerEvent<HTMLCanvasElement>) => {
    const s = stroke.current!;
    const rect = e.currentTarget.getBoundingClientRect();
    const native = e.nativeEvent;
    const batch = native.getCoalescedEvents?.() ?? [];
    for (const p of batch.length ? batch : [native]) {
      const x = ((p.clientX - rect.left) / rect.width) * PAGE_W;
      const y = ((p.clientY - rect.top) / rect.height) * PAGE_H;
      const n = s.pts.length;
      if (n && Math.hypot(x - s.pts[n - 3], y - s.pts[n - 2]) < 1.2) continue;
      s.pts.push(
        Math.round(x * 10) / 10,
        Math.round(y * 10) / 10,
        p.pointerType === "pen" ? Math.round((p.pressure || 0.5) * 100) / 100 : 0.5,
      );
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || pointer.current !== null) return;
    if (e.pointerType === "pen") stylus.current = true;
    else if (e.pointerType === "touch" && stylus.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current = e.pointerId;
    useDiary.setState({ activeId: entryId });
    const ui = useUi.getState();
    const setting = ui.tools[ui.tool];
    stroke.current = { id: newId().slice(0, 8), tool: ui.tool, ...setting, pts: [] };
    addPoints(e);
    preview();
  };
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (pointer.current !== e.pointerId || !stroke.current) return;
    addPoints(e);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(preview);
  };
  const finish = (e: PointerEvent<HTMLCanvasElement>) => {
    if (pointer.current !== e.pointerId) return;
    cancelAnimationFrame(frame.current);
    pointer.current = null;
    const s = stroke.current;
    stroke.current = null;
    if (s?.pts.length) addStroke(entryId, s);
    const top = live.current;
    if (top) {
      const ctx = top.getContext("2d")!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, top.width, top.height);
    }
    if (base.current) base.current.style.visibility = "visible";
  };

  const cursor =
    tool === "eraser" || tool === "marker" ? ring(size * scale) : ring(Math.max(8, size * scale));

  return (
    <div
      className="ink-layer"
      style={{ pointerEvents: drawing ? "auto" : "none", zIndex: drawing ? 10 : 3 }}
    >
      <canvas ref={base} className="ink-canvas" style={canvasStyle} />
      <canvas
        ref={live}
        aria-label="Drawing surface"
        className="ink-canvas touch-none"
        style={{ ...canvasStyle, cursor: drawing ? cursor : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
    </div>
  );
});
