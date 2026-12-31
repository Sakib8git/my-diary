"use client";

import { EditorContent, useEditor, type Editor, type JSONContent } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import {
  BODY_BOTTOM,
  BODY_TOP,
  fontCss,
  PAGE_W,
  RULE,
} from "@/lib/diary/constants";
import type { TextElement } from "@/lib/diary/types";
import { clamp, isBlankDoc, textMetrics } from "@/lib/diary/util";
import { carryOver, discardElement, redo, removeElement, undo, updateElement, useDiary } from "@/store/diary";
import { useUi } from "@/store/ui";
import { GripIcon, TrashIcon } from "../ui/icons";
import { extensions } from "./extensions";
import { useDrag } from "./useDrag";

export const textStyle = (el: TextElement): CSSProperties => {
  const { lineHeight, shift } = textMetrics(el);
  return {
    fontFamily: fontCss(el.font),
    fontSize: el.size,
    color: el.color,
    lineHeight: `${lineHeight}px`,
    transform: `translateY(${shift.toFixed(2)}px)`,
  };
};

/** Applies only what differs, so the caret stays put through undo and remote changes. */
function applyDoc(editor: Editor, doc: JSONContent) {
  const { state, schema, view } = editor;
  const next = schema.nodeFromJSON(doc);
  const start = state.doc.content.findDiffStart(next.content);
  if (start === null) return;
  const end = state.doc.content.findDiffEnd(next.content);
  if (end) {
    const overlap = Math.max(0, start - Math.min(end.a, end.b));
    try {
      const tr = state.tr
        .replace(start, end.a + overlap, next.slice(start, end.b + overlap))
        .setMeta("preventUpdate", true);
      if (tr.doc.eq(next)) return view.dispatch(tr);
    } catch {
      // Falls through to a full replacement.
    }
  }
  editor.commands.setContent(doc, { emitUpdate: false });
}

/** Finds where the text first runs past the foot of the page. */
function findOverflow(editor: Editor, top: number, limit: number, scale: number) {
  const { doc } = editor.state;
  const below = (pos: number) => {
    const c = editor.view.coordsAtPos(pos);
    return ((c.top + c.bottom) / 2 - top) / scale > limit;
  };
  let lo = 1;
  let hi = doc.content.size - 1;
  if (hi < 1 || !below(hi)) return null;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (below(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

interface Props {
  entryId: string;
  element: TextElement;
  scale: number;
}

export const TextBlock = memo(function TextBlock({ entryId, element, scale }: Props) {
  const elementId = element.id;
  const latest = useRef(element);
  const applied = useRef<JSONContent>(element.doc);
  const checkFit = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const writing = useUi((s) => s.mode === "write");
  const selected = useUi((s) => s.selected === element.id);
  const focus = useUi((s) => (s.focus?.elementId === element.id ? s.focus : null));

  const editor = useEditor({
    extensions,
    content: element.doc,
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        class: "ink-text",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Diary text",
        spellcheck: "false",
        autocapitalize: "sentences",
      },
      handleKeyDown: (_view, e) => {
        const mod = e.ctrlKey || e.metaKey;
        if (mod && !e.altKey && e.key.toLowerCase() === "z") {
          e.preventDefault();
          (e.shiftKey ? redo : undo)(entryId);
          return true;
        }
        if (mod && e.key.toLowerCase() === "y") {
          e.preventDefault();
          redo(entryId);
          return true;
        }
        if (e.key === "Escape") {
          (e.target as HTMLElement).blur();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      const doc = editor.getJSON();
      applied.current = doc;
      checkFit.current = true;
      updateElement(entryId, element.id, { doc }, `type:${element.id}`);
    },
    onFocus: ({ editor }) => {
      useDiary.setState({ activeId: entryId });
      useUi.getState().set({
        editor: { instance: editor, entryId, elementId: element.id },
        selected: element.id,
      });
    },
    onBlur: ({ event }) => {
      const to = event.relatedTarget as HTMLElement | null;
      if (to?.closest("[data-keep-editor]") || !document.hasFocus()) return;
      const ui = useUi.getState();
      if (ui.selected === element.id) ui.set({ selected: null });
      if (ui.editor?.elementId === element.id) ui.set({ editor: null });
      const others = useDiary.getState().pages[entryId]?.content.elements.length ?? 0;
      if (others > 1 && isBlankDoc(latest.current.doc)) {
        // Let the click that caused the blur land first.
        setTimeout(() => {
          if (useUi.getState().selected !== element.id) discardElement(entryId, element.id);
        });
      }
    },
  });

  const flow = useCallback(() => {
    // Read from the store, not from props: this can run again before React has caught up with
    // the text it has just moved, and must not move the same text twice.
    const el = useDiary
      .getState()
      .pages[entryId]?.content.elements.find((e): e is TextElement => e.id === elementId);
    const node = box.current;
    if (!el || !editor || editor.isDestroyed || !node) return;
    if (el.doc !== applied.current) {
      applied.current = el.doc;
      applyDoc(editor, el.doc);
    }
    const height = node.offsetHeight;
    if (el.y + height <= BODY_BOTTOM + 2) {
      if (el.needsFlow) updateElement(entryId, el.id, { needsFlow: false }, "flow");
      return;
    }
    const top = node.getBoundingClientRect().top;
    const pos = findOverflow(editor, top, BODY_BOTTOM - el.y, scale);
    if (pos === null) return;
    const { doc, selection } = editor.state;
    const $pos = doc.resolve(pos);
    const midParagraph = $pos.parentOffset > 0;
    const cut = midParagraph ? pos : $pos.before();
    if (cut <= 1) {
      // Nothing fits below this point, so move the block up instead.
      const y = Math.max(BODY_TOP, Math.floor((BODY_BOTTOM - height - BODY_TOP) / RULE) * RULE + BODY_TOP);
      if (y < el.y) updateElement(entryId, el.id, { y }, "flow");
      return;
    }
    const follows = editor.isFocused && selection.from >= pos;
    const caret = follows ? Math.max(1, selection.from - cut + (midParagraph ? 1 : 0)) : null;
    if (follows) {
      // Holds on to keystrokes (and the phone keyboard) while the page turns.
      document.querySelector<HTMLTextAreaElement>("#keystroke-catcher")?.focus({ preventScroll: true });
    }
    carryOver(
      entryId,
      el,
      { head: doc.cut(0, cut).toJSON(), tail: doc.cut(cut).toJSON(), midParagraph },
      caret,
    );
  }, [editor, entryId, elementId, scale]);

  useLayoutEffect(() => {
    const was = latest.current;
    latest.current = element;
    if (was.size !== element.size || was.font !== element.font || was.spacing !== element.spacing)
      checkFit.current = true;
    if (editor && element.doc !== applied.current) {
      applied.current = element.doc;
      applyDoc(editor, element.doc);
    }
    if (checkFit.current || element.needsFlow) {
      checkFit.current = false;
      // Measuring with a fallback font would break the text in the wrong place. Reading the
      // height first makes the browser notice any font this text has only just called for.
      void box.current?.offsetHeight;
      if (document.fonts.status === "loaded") flow();
      else void document.fonts.ready.then(flow);
    }
  }, [editor, element, flow]);

  useEffect(() => {
    if (!focus || !editor) return;
    let live = true;
    // Runs once the editor has finished attaching itself, but before any further input.
    queueMicrotask(() => {
      if (!live || editor.isDestroyed || useUi.getState().focus !== focus) return;
      const catcher = document.querySelector<HTMLTextAreaElement>("#keystroke-catcher");
      const typed = catcher?.value ?? "";
      if (catcher) catcher.value = "";
      useUi.getState().set({ focus: null });
      // editor.commands.focus() waits a frame, by which time the text may have run on again.
      const { view } = editor;
      const end = view.state.doc.content.size;
      const caret = focus.caret === "end" ? end : Math.min(focus.caret, end);
      view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(caret), -1)));
      view.dom.focus({ preventScroll: true });
      view.focus();
      if (!typed) return;
      // One transaction, since each dispatch may itself fill the page and move on.
      const { tr } = view.state;
      typed.split("\n").forEach((line, i) => {
        if (i > 0) tr.split(tr.selection.from);
        if (line) tr.insertText(line);
      });
      view.dispatch(tr);
    });
    return () => {
      live = false;
    };
  }, [focus, editor]);

  const snapY = (y: number) => {
    const line = BODY_TOP + Math.round((y - BODY_TOP) / RULE) * RULE;
    return Math.abs(line - y) < 8 ? line : y;
  };
  const place = ({ dx, dy }: { dx: number; dy: number }) => {
    const height = box.current?.offsetHeight ?? RULE;
    return {
      x: clamp(element.x + dx, 14, PAGE_W - 80),
      y: clamp(snapY(element.y + dy), 20, Math.max(20, BODY_BOTTOM - height)),
    };
  };
  const width = (dx: number) => clamp(element.w + dx, 70, PAGE_W - element.x - 14);

  const move = useDrag(scale, (d) => {
    const at = place(d);
    updateElement(entryId, element.id, { ...at, w: Math.min(element.w, PAGE_W - at.x - 14) });
  });
  const resize = useDrag(scale, (d) => {
    checkFit.current = true;
    updateElement(entryId, element.id, { w: width(d.dx) });
  });

   
  const at = move.delta ? place(move.delta) : element;
  const w = resize.delta ? width(resize.delta.dx) : element.w;
  const lifted = Boolean(move.delta);

  return (
    <div
      ref={box}
      data-text-block={element.id}
      className={`text-block group absolute ${selected || lifted ? "is-selected" : ""}`}
      style={{ left: at.x, top: at.y, width: w, zIndex: selected ? 5 : 2 }}
    >
      <div style={textStyle(element)}>
        <EditorContent editor={editor} />
      </div>
      {writing && (
        <div className="block-tools" data-keep-editor>
          <button
            type="button"
            aria-label="Move this text"
            title="Drag to move"
            className="block-handle block-grip"
            {...move.handlers}
          >
            <GripIcon />
          </button>
          <button
            type="button"
            aria-label="Resize this text"
            title="Drag to change the width"
            className="block-handle block-resize"
            {...resize.handlers}
          />
          <button
            type="button"
            aria-label="Delete this text"
            title="Delete this text"
            className="block-handle block-delete"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              useUi.getState().set({ editor: null, selected: null });
              removeElement(entryId, element.id);
            }}
          >
            <TrashIcon />
          </button>
        </div>
      )}
    </div>
  );
});
