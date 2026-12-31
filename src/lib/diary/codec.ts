import type { PageContent, PageElement, Stroke } from "./types";

/**
 * Ink is stored as delta-encoded integers (tenths of a page unit), roughly a fifth of the
 * size of plain JSON points. Strokes are immutable, so each is only encoded once.
 */
const cache = new WeakMap<Stroke, string>();

export function encodeStroke(s: Stroke): string {
  const hit = cache.get(s);
  if (hit) return hit;
  const out: number[] = [];
  let px = 0;
  let py = 0;
  for (let i = 0; i < s.pts.length; i += 3) {
    const x = Math.round(s.pts[i] * 10);
    const y = Math.round(s.pts[i + 1] * 10);
    out.push(x - px, y - py, Math.round(s.pts[i + 2] * 100));
    px = x;
    py = y;
  }
  const str = [s.id, s.tool, s.color, s.size, out.join(" ")].join("|");
  cache.set(s, str);
  return str;
}

export function decodeStroke(str: string): Stroke {
  const [id, tool, color, size, data] = str.split("|");
  const nums = data ? data.split(" ").map(Number) : [];
  const pts: number[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 2 < nums.length; i += 3) {
    x += nums[i];
    y += nums[i + 1];
    pts.push(x / 10, y / 10, nums[i + 2] / 100);
  }
  return { id, tool: tool as Stroke["tool"], color, size: Number(size), pts };
}

export interface EncodedPage {
  elements: string;
  drawing: string;
}

export const encodePage = (c: PageContent): EncodedPage => ({
  elements: JSON.stringify(c.elements),
  drawing: c.strokes.map(encodeStroke).join("\n"),
});

export const decodePage = (p: EncodedPage): PageContent => ({
  elements: JSON.parse(p.elements || "[]") as PageElement[],
  strokes: p.drawing ? p.drawing.split("\n").map(decodeStroke) : [],
});

export const inkBytes = (strokes: Stroke[]) =>
  strokes.reduce((n, s) => n + encodeStroke(s).length + 1, 0);
