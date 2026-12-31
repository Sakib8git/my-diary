"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { useUi } from "@/store/ui";

export function Overlays() {
  const toast = useUi((s) => s.toast);
  const confirm = useUi((s) => s.confirm);
  const set = useUi((s) => s.set);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => set({ toast: null }), 6000);
    return () => clearTimeout(t);
  }, [toast, set]);

  return (
    <>
      <div aria-live="polite" className="toast-area">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              className="toast"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {confirm && (
          <motion.div
            className="scrim confirm-wrap"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => e.target === e.currentTarget && set({ confirm: null })}
            onKeyDown={(e) => e.key === "Escape" && set({ confirm: null })}
          >
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
              aria-describedby="confirm-body"
              className="confirm"
              initial={{ y: 14, scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
            >
              <h2 id="confirm-title">{confirm.title}</h2>
              <p id="confirm-body">{confirm.body}</p>
              <div className="flex justify-end gap-3">
                <button type="button" className="text-button" autoFocus onClick={() => set({ confirm: null })}>
                  Keep it
                </button>
                <button
                  type="button"
                  className="primary-button danger"
                  onClick={() => {
                    set({ confirm: null });
                    confirm.run();
                  }}
                >
                  {confirm.action}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
