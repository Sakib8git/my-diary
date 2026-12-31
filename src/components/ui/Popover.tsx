"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** A small card that opens from a toolbar button and stays inside the window. */
export function Popover({
  label,
  trigger,
  children,
  className = "",
  disabled,
}: {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ x: number; up: boolean }>({ x: 0, up: true });

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !root.current || !card.current) return;
    const at = root.current.getBoundingClientRect();
    const w = card.current.offsetWidth;
    const centre = at.left + at.width / 2;
    const left = Math.min(Math.max(centre - w / 2, 8), window.innerWidth - w - 8);
     
    setPlace({ x: left - at.left, up: at.top > window.innerHeight / 2 });
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={`tool ${open ? "is-on" : ""} ${className}`}
        aria-label={label}
        title={label}
        aria-expanded={open}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={card}
            role="dialog"
            aria-label={label}
            className="popover"
            style={{ left: place.x, ...(place.up ? { bottom: "calc(100% + 10px)" } : { top: "calc(100% + 10px)" }) }}
            initial={{ opacity: 0, y: place.up ? 6 : -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: place.up ? 4 : -4 }}
            transition={{ duration: 0.16 }}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Swatches({
  colors,
  value,
  onPick,
  custom = "Custom colour",
}: {
  colors: { label: string; value: string }[];
  value: string | null;
  onPick: (color: string) => void;
  custom?: string;
}) {
  const own = value && !colors.some((c) => c.value === value) ? value : null;
  return (
    <div className="flex items-center gap-2">
      {colors.map((c) => (
        <button
          key={c.value}
          type="button"
          className={`swatch ${value === c.value ? "is-on" : ""}`}
          style={{ backgroundColor: c.value }}
          aria-label={c.label}
          aria-pressed={value === c.value}
          title={c.label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(c.value)}
        />
      ))}
      <label
        className={`swatch swatch-custom ${own ? "is-on" : ""}`}
        style={own ? { background: own } : undefined}
        title={custom}
      >
        <input
          type="color"
          aria-label={custom}
          value={own ?? value ?? "#23201d"}
          onChange={(e) => onPick(e.target.value)}
        />
      </label>
    </div>
  );
}
