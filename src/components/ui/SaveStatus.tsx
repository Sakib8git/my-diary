"use client";

import { flush, useDiary, type SaveState } from "@/store/diary";

const TEXT: Record<SaveState, string> = {
  saved: "Saved",
  saving: "Saving…",
  offline: "Kept offline",
  error: "Not saved. Retry",
};

export function SaveStatus() {
  const save = useDiary((s) => s.save);
  const local = useDiary((s) => s.backend?.kind === "local");
  const text = TEXT[save];
  return (
    <span role="status" className={`save-status is-${save}`}>
      <i />
      {save === "error" ? (
        <button type="button" onClick={() => void flush()}>
          {text}
        </button>
      ) : (
        <span>
          {text}
          {save === "saved" && local && <span className="wide-only"> on this device</span>}
        </span>
      )}
    </span>
  );
}
