"use client";

import { memo } from "react";
import { PAGE_H, PAGE_W } from "@/lib/diary/constants";
import type { ImageElement } from "@/lib/diary/types";
import { clamp } from "@/lib/diary/util";
import { removeElement, updateElement, useDiary } from "@/store/diary";
import { useUi } from "@/store/ui";
import { TrashIcon } from "../ui/icons";
import { useDrag } from "./useDrag";
import { useImageUrl } from "./useImageUrl";

export function Photo({ element }: { element: ImageElement }) {
  const { url, failed } = useImageUrl(element.path);
  return (
    <div className="photo" style={{ transform: `rotate(${element.tilt}deg)` }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- private, user-owned files
        <img src={url} alt="" draggable={false} />
      ) : (
        <div className="photo-empty">{failed ? "Photo unavailable" : ""}</div>
      )}
    </div>
  );
}

interface Props {
  entryId: string;
  element: ImageElement;
  scale: number;
}

export const ImageBlock = memo(function ImageBlock({ entryId, element, scale }: Props) {
  const selected = useUi((s) => s.selected === element.id);
  const ratio = element.h / element.w;

  const place = (dx: number, dy: number) => ({
    x: clamp(element.x + dx, 40 - element.w, PAGE_W - 40),
    y: clamp(element.y + dy, 40 - element.h, PAGE_H - 40),
  });
  const width = (dx: number) => clamp(element.w + dx, 60, PAGE_W);
  const select = () => {
    useDiary.setState({ activeId: entryId });
    useUi.getState().set({ selected: element.id });
  };
  const move = useDrag(
    scale,
    (d) => updateElement(entryId, element.id, place(d.dx, d.dy)),
    // Focusing the photo also lets go of any text being edited.
    (e) => e.currentTarget.focus({ preventScroll: true }),
  );
  const resize = useDrag(scale, (d) => {
    const w = width(d.dx);
    updateElement(entryId, element.id, { w, h: w * ratio });
  });
  const remove = () => {
    useUi.getState().set({ selected: null });
    removeElement(entryId, element.id);
  };

  const at = move.delta ? place(move.delta.dx, move.delta.dy) : element;
  const w = resize.delta ? width(resize.delta.dx) : element.w;

  return (
    <div
      className={`group absolute ${selected ? "is-selected" : ""}`}
      style={{ left: at.x, top: at.y, width: w, height: w * ratio, zIndex: selected ? 4 : 1 }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="Photo. Use the arrow keys to move it, or Delete to remove it."
        className="h-full w-full cursor-grab touch-none outline-none active:cursor-grabbing"
        onFocus={select}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 16 : 4;
          const by = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          }[e.key];
          if (by) {
            e.preventDefault();
            e.stopPropagation();
            updateElement(entryId, element.id, place(by[0], by[1]), `nudge:${element.id}`);
          } else if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            remove();
          }
        }}
        {...move.handlers}
      >
        <Photo element={element} />
      </div>
      <div className="block-tools">
        <button
          type="button"
          aria-label="Resize this photo"
          className="block-handle photo-resize"
          {...resize.handlers}
        />
        <button
          type="button"
          aria-label="Delete this photo"
          title="Delete this photo"
          className="block-handle block-delete"
          onClick={remove}
        >
          <TrashIcon />
        </button>
      </div>
    </div>
  );
});
