import { useCallback, useRef, useState, type PointerEvent } from "react";

export interface Delta {
  dx: number;
  dy: number;
}

/** Pointer dragging in page units. Reports live movement, then commits once at the end. */
export function useDrag(scale: number, onEnd: (d: Delta) => void, onStart?: (e: PointerEvent<HTMLElement>) => void) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const [delta, setDelta] = useState<Delta | null>(null);

  const at = (e: PointerEvent) => ({
    dx: (e.clientX - start.current!.x) / scale,
    dy: (e.clientY - start.current!.y) / scale,
  });

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
      onStart?.(e);
    },
    [onStart],
  );
  const onPointerMove = (e: PointerEvent) => {
    if (start.current?.id === e.pointerId) setDelta(at(e));
  };
  const onPointerUp = (e: PointerEvent) => {
    if (start.current?.id !== e.pointerId) return;
    const d = at(e);
    start.current = null;
    setDelta(null);
    if (Math.abs(d.dx) + Math.abs(d.dy) > 1) onEnd(d);
  };
  const onPointerCancel = () => {
    start.current = null;
    setDelta(null);
  };
  return { delta, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } };
}
