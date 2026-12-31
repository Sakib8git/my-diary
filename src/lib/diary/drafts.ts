import type { EntryMeta, PageContent } from "./types";
import { decodePage, encodePage, type EncodedPage } from "./codec";

/**
 * Unsaved work is mirrored to localStorage, which (unlike a network write) completes
 * synchronously and so survives a refresh, a crash or a closed tab.
 */
interface StoredDraft extends EncodedPage {
  meta: EntryMeta;
  isNew: boolean;
}
export interface Draft {
  meta: EntryMeta;
  content: PageContent;
  isNew: boolean;
}

const prefix = (uid: string) => `diary:draft:${uid}:`;

export function writeDraft(uid: string, draft: Draft): boolean {
  try {
    const value: StoredDraft = {
      meta: draft.meta,
      isNew: draft.isNew,
      ...encodePage(draft.content),
    };
    localStorage.setItem(prefix(uid) + draft.meta.id, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(uid: string, id: string) {
  try {
    localStorage.removeItem(prefix(uid) + id);
  } catch {}
}

export function readDrafts(uid: string): Draft[] {
  const found: Draft[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix(uid))) continue;
      try {
        const d = JSON.parse(localStorage.getItem(key)!) as StoredDraft;
        found.push({ meta: d.meta, isNew: d.isNew, content: decodePage(d) });
      } catch {
        localStorage.removeItem(key);
      }
    }
  } catch {}
  return found;
}
