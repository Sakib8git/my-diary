import { describe, expect, it } from "vitest";
import { leafPose, STRIPS, STRIPS_SMALL } from "@/components/book/geometry";
import { appendParagraphs, appendWords } from "@/lib/diary/append";
import { decodePage, encodePage } from "@/lib/diary/codec";
import { highlightStyle } from "@/lib/diary/highlight";
import type { EntryMeta, Stroke } from "@/lib/diary/types";
import { docText, isBlankDoc, prependDoc, sortEntries } from "@/lib/diary/util";

const doc = (...paras: string[]) => ({
  type: "doc",
  content: paras.map((t) => ({ type: "paragraph", ...(t && { content: [{ type: "text", text: t }] }) })),
});

describe("ink codec", () => {
  it("restores strokes to a tenth of a unit", () => {
    const stroke: Stroke = {
      id: "a1",
      tool: "pencil",
      color: "#23201d",
      size: 4,
      pts: [10.1, 20.2, 0.5, 11.7, 19.9, 0.55, 300.4, 799.9, 1, 0, 0, 0.01],
    };
    const eraser: Stroke = { id: "b2", tool: "eraser", color: "#000000", size: 24, pts: [5, 5, 0.5] };
    const page = { elements: [], strokes: [stroke, eraser] };
    expect(decodePage(encodePage(page))).toEqual(page);
  });

  it("handles an empty page", () => {
    expect(decodePage(encodePage({ elements: [], strokes: [] }))).toEqual({ elements: [], strokes: [] });
  });
});

describe("text running on to the next page", () => {
  it("rejoins a paragraph that was split mid-sentence", () => {
    const joined = prependDoc(doc("one ", "two "), doc("three", "four"), true);
    expect(docText(joined)).toBe("one \ntwo three\nfour");
  });
  it("keeps separate paragraphs apart", () => {
    expect(docText(prependDoc(doc("one"), doc("two"), false))).toBe("one\ntwo");
  });
  it("does not leave a blank line above an empty page", () => {
    expect(docText(prependDoc(doc("one"), doc(""), false))).toBe("one");
  });
  it("recognises blank text", () => {
    expect(isBlankDoc(doc("", "  "))).toBe(true);
    expect(isBlankDoc(doc("a"))).toBe(false);
  });
});

describe("page order", () => {
  const entry = (id: string, date: string, order: number) => ({ id, date, order, createdAt: 0 }) as EntryMeta;
  it("goes by date, then by place within the day", () => {
    const list = [entry("c", "2026-02-01", 1), entry("b", "2026-01-01", 2), entry("a", "2026-01-01", 1)];
    expect(sortEntries(list).map((e) => e.id)).toEqual(["a", "b", "c"]);
  });
});

describe("turning leaf", () => {
  it("starts flat on the right and ends flat on the left", () => {
    expect(leafPose(0).every((s) => s.angle === 0 && s.z === 0)).toBe(true);
    const end = leafPose(1);
    expect(end.every((s) => Math.abs(s.angle - Math.PI) < 1e-9)).toBe(true);
    expect(end[STRIPS - 1].x).toBeCloseTo(-(STRIPS - 1) * (560 / STRIPS));
  });
  it("never dips below the pages and always leads with the free edge", () => {
    for (let p = 0; p <= 1; p += 0.02) for (const strips of [STRIPS, STRIPS_SMALL]) {
      const pose = leafPose(p, strips);
      pose.forEach((s, i) => {
        expect(s.z).toBeGreaterThanOrEqual(-1e-9);
        if (i) expect(s.angle).toBeGreaterThanOrEqual(pose[i - 1].angle - 1e-9);
      });
    }
  });
});

describe("highlighter", () => {
  it("refuses a colour that could break out of the style", () => {
    const css = highlightStyle(`red'/><script>`, 9999);
    expect(decodeURIComponent(css.backgroundImage)).not.toContain("script");
    expect(css.backgroundSize).toBe("100% 100%");
  });
});

describe("voice and AI text", () => {
  it("adds spoken words to the line, with one space between", () => {
    expect(docText(appendWords(doc("one"), " two "))).toBe("one two");
    expect(docText(appendWords(doc("one "), "two"))).toBe("one two");
    expect(docText(appendWords(doc(""), "আমি"))).toBe("আমি");
  });
  it("puts paragraphs below existing ones, and replaces a blank page", () => {
    expect(docText(appendParagraphs(doc("one"), "two\n\nthree"))).toBe("one\ntwo\nthree");
    expect(docText(appendParagraphs(doc(""), "two"))).toBe("two");
  });
});
