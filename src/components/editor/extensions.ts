import { Mark, mergeAttributes } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { FONTS, fontCss } from "@/lib/diary/constants";
import { highlightCss } from "@/lib/diary/highlight";
import type { FontId } from "@/lib/diary/types";

const HEX = /^#[0-9a-f]{6}$/i;

/** Font, size and ink colour for a run of text. Only our own values survive a paste. */
const TextStyle = Mark.create({
  name: "textStyle",
  priority: 110,
  addAttributes() {
    return {
      font: {
        default: null,
        parseHTML: (el) => {
          const v = el.getAttribute("data-font");
          return v && v in FONTS ? v : null;
        },
        renderHTML: ({ font }) =>
          font ? { "data-font": font, style: `font-family:${fontCss(font as FontId)}` } : {},
      },
      size: {
        default: null,
        parseHTML: (el) => {
          const v = Number(el.getAttribute("data-size"));
          return v >= 12 && v <= 96 ? v : null;
        },
        renderHTML: ({ size }) =>
          size ? { "data-size": size, style: `font-size:${Number(size)}px` } : {},
      },
      color: {
        default: null,
        parseHTML: (el) => {
          const v = el.getAttribute("data-color");
          return v && HEX.test(v) ? v : null;
        },
        renderHTML: ({ color }) =>
          color && HEX.test(color) ? { "data-color": color, style: `color:${color}` } : {},
      },
    };
  },
  parseHTML: () => [
    { tag: "span[data-font]" },
    { tag: "span[data-size]" },
    { tag: "span[data-color]" },
  ],
  renderHTML: ({ HTMLAttributes }) => ["span", mergeAttributes(HTMLAttributes), 0],
});

const Highlight = Mark.create({
  name: "highlight",
  priority: 90,
  addAttributes() {
    return {
      color: { default: "#ffe14a", parseHTML: (el) => el.getAttribute("data-hl") },
      thickness: { default: 62, parseHTML: (el) => Number(el.getAttribute("data-thick")) || 62 },
    };
  },
  parseHTML: () => [{ tag: "mark" }],
  renderHTML: ({ mark }) => [
    "mark",
    {
      class: "hl",
      "data-hl": mark.attrs.color,
      "data-thick": mark.attrs.thickness,
      style: highlightCss(mark.attrs.color, mark.attrs.thickness),
    },
    0,
  ],
});

export const extensions = [
  StarterKit.configure({
    blockquote: false,
    bulletList: false,
    code: false,
    codeBlock: false,
    dropcursor: false,
    gapcursor: false,
    heading: false,
    horizontalRule: false,
    link: false,
    listItem: false,
    listKeymap: false,
    orderedList: false,
    trailingNode: false,
    // Undo is handled per page so that it covers text, ink and photos together.
    undoRedo: false,
  }),
  TextAlign.configure({ types: ["paragraph"] }),
  TextStyle,
  Highlight,
];
