import {
  Bytes,
  collection,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import type { DiaryBackend } from "../backend/types";
import { decodePage, encodePage } from "../diary/codec";
import type { EntryMeta } from "../diary/types";
import { newId } from "../diary/util";
import { database } from "./client";

/*
 * users/{uid}                                       profile + preferences
 * users/{uid}/diaryEntries/{entryId}                date, title, plain text, timestamps
 * users/{uid}/diaryEntries/{entryId}/content/page   text formatting, photo positions, ink
 * users/{uid}/diaryEntries/{entryId}/images/{id}    one small photo each (under 1 MiB)
 */
const userRef = (uid: string) => doc(database(), "users", uid);
const entriesRef = (uid: string) => collection(database(), "users", uid, "diaryEntries");
const entryRef = (uid: string, id: string) => doc(entriesRef(uid), id);
const pageRef = (uid: string, id: string) => doc(entryRef(uid, id), "content", "page");
const imagesRef = (uid: string, entryId: string) => collection(entryRef(uid, entryId), "images");

const millis = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0);

const toMeta = (id: string, d: DocumentData): EntryMeta => ({
  id,
  userId: d.userId,
  title: d.title ?? "",
  date: d.date,
  order: d.order ?? 0,
  text: d.text ?? "",
  continues: d.continues ?? null,
  createdAt: millis(d.createdAt),
  updatedAt: millis(d.updatedAt),
  rev: d.rev ?? "",
});

export function createFirebaseBackend(): DiaryBackend {
  const urls = new Map<string, Promise<string>>();

  return {
    kind: "firebase",

    async loadPreferences(profile) {
      // The copy on this device opens the diary at once; the live subscription catches it up.
      const cached = await getDocFromCache(userRef(profile.uid)).catch(() => null);
      if (cached?.exists()) return cached.data().preferences ?? {};
      const snap = await getDoc(userRef(profile.uid));
      const { displayName, email, photoURL } = profile;
      if (!snap.exists()) {
        // Not awaited: it would never settle while offline, and the cache already has it.
        setDoc(
          userRef(profile.uid),
          { displayName, email, photoURL, createdAt: serverTimestamp(), preferences: {} },
          { merge: true },
        ).catch((e) => console.error("Could not create the profile", e));
        return {};
      }
      return snap.data().preferences ?? {};
    },

    savePreferences: (uid, changes) =>
      setDoc(userRef(uid), { preferences: changes }, { merge: true }),

    subscribePreferences: (uid, onChange) =>
      onSnapshot(
        userRef(uid),
        (snap) => {
          if (snap.exists()) onChange(snap.data().preferences ?? {});
        },
        (e) => console.warn("Settings will not update from other windows", e),
      ),

    subscribeEntries(uid, onChange, onError) {
      return onSnapshot(
        entriesRef(uid),
        { includeMetadataChanges: true },
        (snap) =>
          onChange(
            snap.docs.map((d) => toMeta(d.id, d.data())),
            snap.metadata.fromCache,
          ),
        onError,
      );
    },

    async loadPage(uid, meta) {
      // A cached page with the entry's latest revision needs no trip to the server.
      const cached = await getDocFromCache(pageRef(uid, meta.id)).catch(() => null);
      const fresh = cached?.exists() && cached.data().rev === meta.rev;
      const snap = fresh ? cached : await getDoc(pageRef(uid, meta.id));
      if (snap.exists()) {
        const d = snap.data();
        // Offline, an old cached copy must not be edited over newer work on the server.
        if (snap.metadata.fromCache && d.rev !== meta.rev) {
          throw new Error("This page has not been downloaded to this device yet.");
        }
        return { content: decodePage({ elements: d.elements, drawing: d.drawing }), rev: d.rev };
      }
      if (snap.metadata.fromCache) {
        throw new Error("This page has not been downloaded to this device yet.");
      }
      return null;
    },

    savePage(meta, content) {
      const { id, userId, createdAt, updatedAt, ...rest } = meta;
      const batch = writeBatch(database());
      batch.set(entryRef(userId, id), {
        ...rest,
        userId,
        createdAt: Timestamp.fromMillis(createdAt),
        updatedAt: Timestamp.fromMillis(updatedAt),
      });
      batch.set(pageRef(userId, id), { ...encodePage(content), userId, rev: meta.rev });
      return batch.commit();
    },

    async deleteEntry(uid, id) {
      const images = await getDocs(imagesRef(uid, id)).catch(() => null);
      const batch = writeBatch(database());
      images?.forEach((image) => batch.delete(image.ref));
      batch.delete(pageRef(uid, id));
      batch.delete(entryRef(uid, id));
      await batch.commit();
    },

    async uploadImage(uid, entryId, image) {
      const id = newId();
      const data = Bytes.fromUint8Array(new Uint8Array(await image.arrayBuffer()));
      const path = `${entryId}/${id}`;
      const stored = setDoc(doc(imagesRef(uid, entryId), id), {
        userId: uid,
        type: image.type,
        data,
      });
      urls.set(path, Promise.resolve(URL.createObjectURL(image)));
      // Firestore keeps the photo on this device and sends it when it can, so a slow or missing
      // connection should not hold up the page. A refusal by the server still counts as failure.
      await Promise.race([stored, new Promise((r) => setTimeout(r, navigator.onLine ? 8000 : 0))]);
      stored.catch((e) => console.error("A photo could not be stored", e));
      return path;
    },

    imageUrl(uid, path) {
      let url = urls.get(path);
      if (!url) {
        const [entryId, id] = path.split("/");
        const at = doc(imagesRef(uid, entryId), id);
        url = getDocFromCache(at)
          .catch(() => getDoc(at))
          .then((snap) => {
            if (!snap.exists()) throw new Error("Photo not found");
            const { data, type } = snap.data() as { data: Bytes; type: string };
            return URL.createObjectURL(new Blob([data.toUint8Array() as BlobPart], { type }));
          });
        url.catch(() => urls.delete(path));
        urls.set(path, url);
      }
      return url;
    },
  };
}
