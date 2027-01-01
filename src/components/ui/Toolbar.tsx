"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  FONT_IDS,
  FONTS,
  fontCss,
  HIGHLIGHTS,
  INKS,
  SPACINGS,
  THICKNESS,
} from "@/lib/diary/constants";
import { photoElement, preparePhoto } from "@/lib/diary/photo";
import type { FontId, InkTool, PenStyle, TextElement } from "@/lib/diary/types";
import { clamp, isBlankDoc } from "@/lib/diary/util";
import { clearDrawing, editPage, redo, setPrefs, undo, updateElement, useDiary } from "@/store/diary";
import { useUi } from "@/store/ui";
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  DownIcon,
  DrawIcon,
  EraserIcon,
  MarkerIcon,
  PencilIcon,
  PenIcon,
  PhotoIcon,
  RedoIcon,
  SpacingIcon,
  TrashIcon,
  UndoIcon,
  WriteIcon,
} from "./icons";
import { Popover, Swatches } from "./Popover";

const keepFocus = (e: React.MouseEvent) => e.preventDefault();

function currentBlock(): TextElement | undefined {
  const ref = useUi.getState().editor;
  if (!ref) return;
  const el = useDiary.getState().pages[ref.entryId]?.content.elements.find((e) => e.id === ref.elementId);
  return el?.type === "text" ? el : undefined;
}

const liveEditor = () => {
  const ref = useUi.getState().editor;
  return ref && !ref.instance.isDestroyed ? ref : null;
};

/**
 * With words selected, a change applies to them. With only a caret, font and size restyle the
 * whole block, while colour behaves like picking up a different pen.
 */
function applyPen(patch: Partial<PenStyle>) {
  const { prefs } = useDiary.getState();
  const ref = liveEditor();
  const block = currentBlock();
  // Restyling a few chosen words should not change the pen for whatever is written next.
  const restyling = ref && !ref.instance.state.selection.empty && patch.spacing === undefined;
  if (!restyling) setPrefs({ pen: { ...prefs.pen, ...patch } });
  if (!ref || !block) return;
  const { instance, entryId, elementId } = ref;
  const { spacing, ...run } = patch;
  if (spacing !== undefined) updateElement(entryId, elementId, { spacing });
  if (!Object.keys(run).length) return;
  const onlyColor = Object.keys(run).every((k) => k === "color");
  if (!instance.state.selection.empty) instance.commands.setMark("textStyle", run);
  else if (onlyColor && !isBlankDoc(block.doc)) instance.commands.setMark("textStyle", run);
  else updateElement(entryId, elementId, run, "pen");
}

function wordAt(editor: Editor) {
  const { $from } = editor.state.selection;
  const text = $from.parent.textBetween(0, $from.parent.content.size, undefined, "\ufffc");
  let a = $from.parentOffset;
  let b = a;
  while (a > 0 && /\S/.test(text[a - 1]) && text[a - 1] !== "\ufffc") a--;
  while (b < text.length && /\S/.test(text[b]) && text[b] !== "\ufffc") b++;
  return a === b ? null : { from: $from.start() + a, to: $from.start() + b };
}

function applyHighlight(patch: Partial<{ color: string; thickness: number }>) {
  const ui = useUi.getState();
  const highlight = { ...ui.highlight, ...patch };
  ui.set({ highlight });
  const editor = liveEditor()?.instance;
  if (!editor) return;
  const { empty, from } = editor.state.selection;
  if (!empty) editor.commands.setMark("highlight", highlight);
  else if (editor.isActive("highlight"))
    editor.chain().extendMarkRange("highlight").setMark("highlight", highlight).setTextSelection(from).run();
  else {
    const word = wordAt(editor);
    if (word) editor.chain().setTextSelection(word).setMark("highlight", highlight).setTextSelection(from).run();
    else editor.commands.setMark("highlight", highlight);
  }
}

function removeHighlight() {
  const editor = liveEditor()?.instance;
  if (!editor) return;
  const { empty, from } = editor.state.selection;
  if (empty) editor.chain().extendMarkRange("highlight").unsetMark("highlight").setTextSelection(from).run();
  else editor.commands.unsetMark("highlight");
}

function WriteTools() {
  const ref = useUi((s) => s.editor);
  const pen = useDiary((s) => s.prefs.pen);
  const highlight = useUi((s) => s.highlight);
  // Only the style, so that typing does not redraw the toolbar.
  const block = useDiary(
    useShallow((s) => {
      const el = ref && s.pages[ref.entryId]?.content.elements.find((e) => e.id === ref.elementId);
      return el?.type === "text"
        ? { font: el.font, size: el.size, color: el.color, spacing: el.spacing }
        : undefined;
    }),
  );
  const now = useEditorState({
    editor: ref?.instance ?? null,
    selector: ({ editor }) => {
      if (!editor || editor.isDestroyed) return null;
      const run = editor.getAttributes("textStyle");
      return {
        font: (run.font ?? null) as FontId | null,
        size: (run.size ?? null) as number | null,
        color: (run.color ?? null) as string | null,
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        highlighted: editor.isActive("highlight"),
        align: (editor.getAttributes("paragraph").textAlign ?? "left") as string,
      };
    },
  });

  const base = block ?? pen;
  const font = now?.font ?? base.font;
  const size = now?.size ?? base.size;
  const color = now?.color ?? base.color;
  const align = now?.align ?? "left";
  const AlignIcon =
    { center: AlignCenterIcon, right: AlignRightIcon, justify: AlignJustifyIcon }[align] ?? AlignLeftIcon;
  const resize = (by: number) => applyPen({ size: clamp(size + by, 14, 72) });

  return (
    <>
      <Popover
        label="Handwriting"
        className="tool-font"
        trigger={
          <>
            <span className="truncate" style={{ fontFamily: fontCss(font) }}>
              {FONTS[font].label}
            </span>
            <DownIcon width={14} height={14} />
          </>
        }
      >
        {(close) => (
          <div className="flex w-52 flex-col" role="listbox" aria-label="Handwriting">
            {FONT_IDS.map((id) => (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={id === font}
                className={`font-option ${id === font ? "is-on" : ""}`}
                style={{ fontFamily: fontCss(id) }}
                onMouseDown={keepFocus}
                onClick={() => {
                  applyPen({ font: id });
                  close();
                }}
              >
                {FONTS[id].label}
              </button>
            ))}
          </div>
        )}
      </Popover>

      <div className="stepper" role="group" aria-label="Text size">
        <button type="button" className="tool" aria-label="Smaller" title="Smaller" onMouseDown={keepFocus} onClick={() => resize(-2)}>
          −
        </button>
        <output aria-label="Text size">{size}</output>
        <button type="button" className="tool" aria-label="Larger" title="Larger" onMouseDown={keepFocus} onClick={() => resize(2)}>
          +
        </button>
      </div>

      <Popover
        label="Ink colour"
        trigger={<span className="ink-dot" style={{ backgroundColor: color }} />}
      >
        {() => <Swatches colors={INKS} value={color} onPick={(c) => applyPen({ color: c })} custom="Your own ink" />}
      </Popover>

      <Popover
        label="Highlighter"
        trigger={
          <span className="relative grid place-items-center">
            <MarkerIcon />
            <i className="tool-tint" style={{ backgroundColor: highlight.color }} />
          </span>
        }
      >
        {() => (
          <div className="flex flex-col gap-3">
            <Swatches
              colors={HIGHLIGHTS}
              value={highlight.color}
              onPick={(c) => applyHighlight({ color: c })}
              custom="Your own highlighter"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-1" role="group" aria-label="Highlighter thickness">
                {THICKNESS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className={`tool ${highlight.thickness === t.value ? "is-on" : ""}`}
                    aria-label={`${t.label} highlighter`}
                    aria-pressed={highlight.thickness === t.value}
                    title={t.label}
                    onMouseDown={keepFocus}
                    onClick={() => applyHighlight({ thickness: t.value })}
                  >
                    <i
                      className="block w-6 rounded-sm"
                      style={{ height: 3 + t.value / 8, backgroundColor: highlight.color }}
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="text-button"
                disabled={!ref}
                onMouseDown={keepFocus}
                onClick={removeHighlight}
              >
                Remove
              </button>
            </div>
            {!ref && <p className="hint">Select some words on the page, then pick a colour.</p>}
          </div>
        )}
      </Popover>

      <span className="divider" />
      <button
        type="button"
        className={`tool font-serif text-lg font-bold ${now?.bold ? "is-on" : ""}`}
        aria-label="Bold"
        aria-pressed={now?.bold ?? false}
        title="Bold"
        disabled={!ref}
        onMouseDown={keepFocus}
        onClick={() => liveEditor()?.instance.commands.toggleMark("bold")}
      >
        B
      </button>
      <button
        type="button"
        className={`tool font-serif text-lg italic ${now?.italic ? "is-on" : ""}`}
        aria-label="Italic"
        aria-pressed={now?.italic ?? false}
        title="Italic"
        disabled={!ref}
        onMouseDown={keepFocus}
        onClick={() => liveEditor()?.instance.commands.toggleMark("italic")}
      >
        I
      </button>
      <Popover label="Alignment" trigger={<AlignIcon />} disabled={!ref}>
        {(close) => (
          <div className="flex gap-1">
            {(
              [
                ["left", "Left", AlignLeftIcon],
                ["center", "Centre", AlignCenterIcon],
                ["right", "Right", AlignRightIcon],
                ["justify", "Justified", AlignJustifyIcon],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                className={`tool ${align === value ? "is-on" : ""}`}
                aria-label={label}
                title={label}
                onMouseDown={keepFocus}
                onClick={() => {
                  liveEditor()?.instance.commands.setTextAlign(value);
                  close();
                }}
              >
                <Icon />
              </button>
            ))}
          </div>
        )}
      </Popover>
      <Popover label="Line spacing" trigger={<SpacingIcon />}>
        {(close) => (
          <div className="flex w-40 flex-col">
            {SPACINGS.map((s) => (
              <button
                key={s.value}
                type="button"
                className={`menu-option ${base.spacing === s.value ? "is-on" : ""}`}
                onMouseDown={keepFocus}
                onClick={() => {
                  applyPen({ spacing: s.value });
                  close();
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </Popover>
    </>
  );
}

const DRAW_TOOLS: { id: InkTool; label: string; Icon: typeof PenIcon; min: number; max: number }[] = [
  { id: "pen", label: "Pen", Icon: PenIcon, min: 1, max: 16 },
  { id: "pencil", label: "Pencil", Icon: PencilIcon, min: 1, max: 20 },
  { id: "marker", label: "Highlighter", Icon: MarkerIcon, min: 6, max: 44 },
  { id: "eraser", label: "Eraser", Icon: EraserIcon, min: 6, max: 80 },
];

function DrawTools({ activeId }: { activeId: string | null }) {
  const tool = useUi((s) => s.tool);
  const setting = useUi((s) => s.tools[s.tool]);
  const setTool = useUi((s) => s.setTool);
  const hasInk = useDiary((s) => Boolean(activeId && s.pages[activeId]?.content.strokes.length));
  const spec = DRAW_TOOLS.find((t) => t.id === tool)!;
  return (
    <>
      {DRAW_TOOLS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={`tool ${tool === id ? "is-on" : ""}`}
          aria-label={label}
          aria-pressed={tool === id}
          title={label}
          onClick={() => useUi.getState().set({ tool: id })}
        >
          <Icon />
        </button>
      ))}
      <span className="divider" />
      <label className="flex items-center gap-2 px-1" title="Brush size">
        <span className="grid h-6 w-6 place-items-center">
          <i
            className="block rounded-full"
            style={{
              width: clamp(setting.size, 3, 22),
              height: clamp(setting.size, 3, 22),
              backgroundColor: tool === "eraser" ? "#cbb9a0" : setting.color,
            }}
          />
        </span>
        <input
          type="range"
          className="slider"
          aria-label="Brush size"
          min={spec.min}
          max={spec.max}
          value={setting.size}
          onChange={(e) => setTool(tool, { size: Number(e.target.value) })}
        />
      </label>
      {tool !== "eraser" && (
        <Popover label="Drawing colour" trigger={<span className="ink-dot" style={{ backgroundColor: setting.color }} />}>
          {() => (
            <Swatches
              colors={tool === "marker" ? HIGHLIGHTS : INKS}
              value={setting.color}
              onPick={(color) => setTool(tool, { color })}
            />
          )}
        </Popover>
      )}
      <button
        type="button"
        className="tool"
        aria-label="Clear the drawing on this page"
        title="Clear the drawing on this page"
        disabled={!hasInk}
        onClick={() => {
          if (!activeId) return;
          clearDrawing(activeId);
          useUi.getState().notify("Drawing cleared. Undo brings it back.");
        }}
      >
        <TrashIcon />
      </button>
    </>
  );
}

export function Toolbar({ visible }: { visible: string[] }) {
  const mode = useUi((s) => s.mode);
  const active = useDiary((s) => s.activeId);
  const activeId = active && visible.includes(active) ? active : (visible[0] ?? null);
  const canUndo = useDiary((s) => Boolean(activeId && s.history[activeId]?.past.length));
  const canRedo = useDiary((s) => Boolean(activeId && s.history[activeId]?.future.length));
  const ready = useDiary((s) => Boolean(activeId && s.pages[activeId]?.status === "ready"));
  const files = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);

  const addPhoto = async (file: File | undefined) => {
    const { backend, profile } = useDiary.getState();
    const { notify, set } = useUi.getState();
    if (!file || !backend || !profile || !activeId) return;
    setAdding(true);
    try {
      const { blob, ratio } = await preparePhoto(file);
      const path = await backend.uploadImage(profile.uid, activeId, blob).catch((e) => {
        console.error("Upload failed", e);
        throw new Error("The photo could not be saved. Please try again.");
      });
      const element = photoElement(path, ratio);
      editPage(activeId, (c) => ({ ...c, elements: [...c.elements, element] }));
      set({ mode: "write", selected: element.id });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const setMode = (next: "write" | "draw") => useUi.getState().set({ mode: next, selected: null, editor: null });

  return (
    <div className="toolbar" role="toolbar" aria-label="Writing tools" data-keep-editor>
      <button
        type="button"
        className={`tool ${mode === "write" ? "is-on" : ""}`}
        aria-label="Write"
        aria-pressed={mode === "write"}
        title="Write"
        onClick={() => setMode("write")}
      >
        <WriteIcon />
      </button>
      <button
        type="button"
        className={`tool ${mode === "draw" ? "is-on" : ""}`}
        aria-label="Draw"
        aria-pressed={mode === "draw"}
        title="Draw"
        onClick={() => setMode("draw")}
      >
        <DrawIcon />
      </button>
      <span className="divider" />
      {mode === "write" ? <WriteTools /> : <DrawTools activeId={activeId} />}
      <span className="divider" />
      <button
        type="button"
        className={`tool ${adding ? "animate-pulse" : ""}`}
        aria-label="Add a photo"
        title="Add a photo"
        disabled={!ready || adding}
        onClick={() => files.current?.click()}
      >
        <PhotoIcon />
      </button>
      <input
        ref={files}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void addPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className="tool"
        aria-label="Undo"
        title="Undo"
        disabled={!canUndo}
        onMouseDown={keepFocus}
        onClick={() => activeId && undo(activeId)}
      >
        <UndoIcon />
      </button>
      <button
        type="button"
        className="tool"
        aria-label="Redo"
        title="Redo"
        disabled={!canRedo}
        onMouseDown={keepFocus}
        onClick={() => activeId && redo(activeId)}
      >
        <RedoIcon />
      </button>
    </div>
  );
}
