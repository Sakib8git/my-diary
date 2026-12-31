import { createStore, delMany, entries, get, keys, set, setMany, update } from "idb-keyval";
import { decodePage, encodePage, type EncodedPage } from "../diary/codec";
import type { EntryMeta, Preferences } from "../diary/types";
import { newId } from "../diary/util";
import type { DiaryBackend } from "./types";

/**
 * Device-only storage (IndexedDB), offered when Firebase has not been configured yet so the
 * diary can be tried straight away.
 */
export function createLocalBackend(): DiaryBackend {
  const store = createStore("personal-diary", "kv");
  const listeners = new Set<() => void>();
  const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("diary");
  const urls = new Map<string, string>();
  const changed = () => {
    listeners.forEach((l) => l());
    channel?.postMessage("changed");
  };

  return {
    kind: "local",
    loadPreferences: async () => (await get<Preferences>("prefs", store)) ?? {},
    async savePreferences(_uid, changes) {
      await update<Partial<Preferences>>("prefs", (was) => ({ ...was, ...changes }), store);
      changed();
    },
    subscribePreferences(_uid, onChange) {
      const read = () =>
        void get<Preferences>("prefs", store).then((prefs) => prefs && onChange(prefs));
      listeners.add(read);
      channel?.addEventListener("message", read);
      return () => {
        listeners.delete(read);
        channel?.removeEventListener("message", read);
      };
    },
    subscribeEntries(_uid, onChange, onError) {
      const read = () =>
        entries<string, unknown>(store)
          .then((all) =>
            onChange(
              all.filter(([k]) => k.startsWith("meta:")).map(([, v]) => v as EntryMeta),
              false,
            ),
          )
          .catch(onError);
      listeners.add(read);
      channel?.addEventListener("message", read);
      void read();
      return () => {
        listeners.delete(read);
        channel?.removeEventListener("message", read);
      };
    },
    async loadPage(_uid, meta) {
      const page = await get<EncodedPage & { rev: string }>(`page:${meta.id}`, store);
      return page ? { content: decodePage(page), rev: page.rev } : null;
    },
    async savePage(meta, content) {
      await setMany(
        [
          [`meta:${meta.id}`, meta],
          [`page:${meta.id}`, { ...encodePage(content), rev: meta.rev }],
        ],
        store,
      );
      changed();
    },
    async deleteEntry(_uid, id) {
      const images = (await keys<string>(store)).filter((k) => k.startsWith(`img:${id}/`));
      await delMany([`meta:${id}`, `page:${id}`, ...images], store);
      changed();
    },
    async uploadImage(_uid, entryId, image) {
      const path = `${entryId}/${newId()}`;
      await set(`img:${path}`, image, store);
      return path;
    },
    async imageUrl(_uid, path) {
      const hit = urls.get(path);
      if (hit) return hit;
      const blob = await get<Blob>(`img:${path}`, store);
      if (!blob) throw new Error("Image not found");
      const url = URL.createObjectURL(blob);
      urls.set(path, url);
      return url;
    },
  };
}
