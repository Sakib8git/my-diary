"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

export function Drawer({
  side,
  title,
  onClose,
  children,
}: {
  side: "left" | "right";
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const off = side === "left" ? "-102%" : "102%";
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  return (
    <>
      <motion.div
        className="scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`drawer ${side}`}
        initial={{ x: off }}
        animate={{ x: 0 }}
        exit={{ x: off }}
        transition={{ duration: 0.38, ease: [0.2, 0.8, 0.2, 1] }}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <header className="drawer-head">
          <h2>{title}</h2>
          <button type="button" className="tool" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>
        <div className="drawer-body">{children}</div>
      </motion.aside>
    </>
  );
}
