import type { Editor } from "@tiptap/react";
import { create } from "zustand";
import type { InkTool } from "@/lib/diary/types";

export interface FocusRequest {
  entryId: string;
  elementId: string;
  /** ProseMirror position, or "end". */
  caret: number | "end";
}

interface ToolSetting {
  color: string;
  size: number;
}

interface Confirm {
  title: string;
  body: string;
  action: string;
  run: () => void;
}

interface UiState {
  mode: "write" | "draw";
  tool: InkTool;
  tools: Record<InkTool, ToolSetting>;
  highlight: { color: string; thickness: number };
  editor: { instance: Editor; entryId: string; elementId: string } | null;
  selected: string | null;
  focus: FocusRequest | null;
  panel: "entries" | "settings" | "assist" | null;
  toast: { id: number; text: string } | null;
  confirm: Confirm | null;
  set: (patch: Partial<UiState>) => void;
  setTool: (tool: InkTool, patch: Partial<ToolSetting>) => void;
  notify: (text: string) => void;
}

export const useUi = create<UiState>((set) => ({
  mode: "write",
  tool: "pen",
  tools: {
    pen: { color: "#1f3f8f", size: 4 },
    pencil: { color: "#4a4643", size: 4 },
    marker: { color: "#ffe14a", size: 18 },
    eraser: { color: "#000000", size: 24 },
  },
  highlight: { color: "#ffe14a", thickness: 62 },
  editor: null,
  selected: null,
  focus: null,
  panel: null,
  toast: null,
  confirm: null,
  set,
  setTool: (tool, patch) =>
    set((s) => ({ tools: { ...s.tools, [tool]: { ...s.tools[tool], ...patch } } })),
  notify: (text) => set({ toast: { id: Date.now(), text } }),
}));
