import type { JSONContent } from "@tiptap/react";
import type { EntryMeta, PageContent, TextElement } from "./types";
import { FONTS, RULE } from "./constants";

export const newId = () => crypto.randomUUID().replaceAll("-", "").slice(0, 20);

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const pad = (n: number) => String(n).padStart(2, "0");
export const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => toDateKey(new Date());
export const fromDateKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const formatDate = (key: string, opts: Intl.DateTimeFormatOptions) =>
  fromDateKey(key).toLocaleDateString(undefined, opts);

export const sortEntries = (list: EntryMeta[]) =>
  [...list].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.order - b.order ||
      a.createdAt - b.createdAt ||
      a.id.localeCompare(b.id),
  );

export const emptyDoc = (): JSONContent => ({ type: "doc", content: [{ type: "paragraph" }] });

export function docText(node: JSONContent): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const inner = (node.content ?? []).map(docText);
  return node.type === "doc" ? inner.join("\n") : inner.join("");
}

export const isBlankDoc = (doc: JSONContent) => docText(doc).trim() === "";

export const pageText = (content: PageContent) =>
  content.elements
    .filter((e): e is TextElement => e.type === "text")
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((e) => docText(e.doc))
    .join("\n")
    .trim();

function maxSize(node: JSONContent, base: number): number {
  let max = 0;
  if (node.type === "text") {
    const mark = node.marks?.find((m) => m.type === "textStyle");
    max = Number(mark?.attrs?.size) || base;
  }
  for (const child of node.content ?? []) max = Math.max(max, maxSize(child, base));
  return max;
}

/** Line box height and the nudge that puts the baseline on the ruled line. */
export function textMetrics(el: Pick<TextElement, "doc" | "font" | "size" | "spacing">) {
  const size = maxSize(el.doc, el.size) || el.size;
  const lines = Math.max(1, Math.ceil((size * 0.92) / RULE));
  const lineHeight = RULE * lines * el.spacing;
  const { ascent, descent } = FONTS[el.font] ?? FONTS.caveat;
  const baseline = (lineHeight - (ascent + descent) * el.size) / 2 + ascent * el.size;
  return { lineHeight, shift: lineHeight - 4 - baseline };
}

/**
 * Joins text that ran off the end of one page to the start of the next. When the next page
 * began mid-paragraph the two halves become one paragraph again.
 */
export function prependDoc(tail: JSONContent, doc: JSONContent, joins: boolean): JSONContent {
  const a = tail.content ?? [];
  const b = isBlankDoc(doc) && (doc.content?.length ?? 0) <= 1 ? [] : (doc.content ?? []);
  if (!joins || !a.length || !b.length) return { type: "doc", content: [...a, ...b] };
  const last = a[a.length - 1];
  const first = b[0];
  const joined = { ...last, content: [...(last.content ?? []), ...(first.content ?? [])] };
  return { type: "doc", content: [...a.slice(0, -1), joined, ...b.slice(1)] };
}
