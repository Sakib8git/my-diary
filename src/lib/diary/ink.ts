import { getStroke } from "perfect-freehand";
import { PAGE_H, PAGE_W } from "./constants";
import type { Stroke } from "./types";

const outlines = new WeakMap<Stroke, Path2D>();

function outline(stroke: Stroke, live: boolean): Path2D {
  const hit = live ? undefined : outlines.get(stroke);
  if (hit) return hit;
  const input: number[][] = [];
  for (let i = 0; i < stroke.pts.length; i += 3) {
    input.push([stroke.pts[i], stroke.pts[i + 1], stroke.pts[i + 2]]);
  }
  const flat = stroke.tool === "marker" || stroke.tool === "eraser";
  // A pressure of exactly .5 is what a mouse reports, so vary the width by speed instead.
  const simulated = input.every((p) => p[2] === 0.5);
  const pts = getStroke(input, {
    size: stroke.size,
    thinning: flat ? 0 : stroke.tool === "pencil" ? 0.35 : 0.55,
    smoothing: 0.6,
    streamline: flat ? 0.3 : 0.42,
    simulatePressure: simulated && !flat,
    last: !live,
  });
  const path = new Path2D();
  if (pts.length) {
    path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    path.closePath();
  }
  if (!live) outlines.set(stroke, path);
  return path;
}

const grains = new Map<string, HTMLCanvasElement>();

/** Graphite catches on the tooth of the paper, so pencil is filled with speckled colour. */
function grain(color: string) {
  const hit = grains.get(color);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 128);
  const img = ctx.getImageData(0, 0, 128, 128);
  let seed = 7;
  for (let i = 3; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const r = seed / 2147483647;
    img.data[i] = r < 0.2 ? 40 : 110 + r * 120;
  }
  ctx.putImageData(img, 0, 0);
  if (grains.size > 24) grains.clear();
  grains.set(color, c);
  return c;
}

export function paintStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, live = false) {
  ctx.save();
  if (stroke.tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000";
  } else if (stroke.tool === "marker") {
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = stroke.color;
  } else if (stroke.tool === "pencil") {
    const pattern = ctx.createPattern(grain(stroke.color), "repeat");
    pattern?.setTransform(new DOMMatrix().scale(0.5));
    ctx.fillStyle = pattern ?? stroke.color;
  } else {
    ctx.fillStyle = stroke.color;
  }
  ctx.fill(outline(stroke, live));
  ctx.restore();
}

export function paintAll(canvas: HTMLCanvasElement, strokes: Stroke[], density: number) {
  const w = Math.round(PAGE_W * density);
  const h = Math.round(PAGE_H * density);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(density, 0, 0, density, 0, 0);
  for (const s of strokes) paintStroke(ctx, s);
}

const bitmaps = new WeakMap<Stroke[], { density: number; canvas: HTMLCanvasElement }>();

/** One finished picture of a page's ink, shared by every strip of a turning leaf. */
export function inkBitmap(strokes: Stroke[], density: number) {
  const hit = bitmaps.get(strokes);
  if (hit && hit.density === density) return hit.canvas;
  const canvas = document.createElement("canvas");
  paintAll(canvas, strokes, density);
  bitmaps.set(strokes, { density, canvas });
  return canvas;
}
