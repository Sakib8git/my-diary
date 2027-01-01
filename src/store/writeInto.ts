import type { JSONContent } from "@tiptap/react";
import { appendParagraphs, appendWords } from "@/lib/diary/append";
import type { TextElement } from "@/lib/diary/types";
import { createEntry, editPage, goToEntry, newTextElement, updateElement, useDiary } from "./diary";
import { useUi } from "./ui";

/** Follows a page to the last one its text has run on to. */
function lastOf(entryId: string): string {
  const { entries } = useDiary.getState();
  let at = entries.findIndex((e) => e.id === entryId);
  while (at >= 0 && entries[at + 1]?.continues === entries[at].id) at++;
  return entries[at]?.id ?? entryId;
}

function add(entryId: string | null, change: (doc: JSONContent) => JSONContent, merge: string) {
  let id = entryId && useDiary.getState().pages[entryId]?.status === "ready" ? lastOf(entryId) : null;
  if (!id) {
    id = createEntry()?.id ?? null;
    if (!id) return null;
    goToEntry(id);
  }
  const page = useDiary.getState().pages[id];
  if (page?.status !== "ready") return null;
  const block = page.content.elements
    .filter((e): e is TextElement => e.type === "text")
    .sort((a, b) => a.y - b.y)
    .at(-1);
  // needsFlow sends whatever no longer fits on to the next page.
  if (block) updateElement(id, block.id, { doc: change(block.doc), needsFlow: true }, merge);
  else {
    const fresh = newTextElement();
    editPage(id, (c) => ({
      ...c,
      elements: [...c.elements, { ...fresh, doc: change(fresh.doc), needsFlow: true }],
    }));
  }
  const home = id;
  setTimeout(() => {
    const end = lastOf(home);
    if (end !== home) goToEntry(end);
  }, 250);
  return home;
}

/** Writes dictated words at the caret, or at the end of the page when nothing is being edited. */
export function writeWords(entryId: string | null, words: string): string | null {
  const open = useUi.getState().editor;
  if (open && !open.instance.isDestroyed && open.instance.isFocused) {
    const { view, state } = open.instance;
    const { $from } = state.selection;
    const before = $from.parent.textBetween(0, $from.parentOffset);
    view.dispatch(state.tr.insertText((before && !/\s$/.test(before) ? " " : "") + words.trim()));
    return open.entryId;
  }
  return add(entryId, (doc) => appendWords(doc, words), "voice");
}

export const writeParagraphs = (entryId: string | null, text: string) =>
  add(entryId, (doc) => appendParagraphs(doc, text), "");
