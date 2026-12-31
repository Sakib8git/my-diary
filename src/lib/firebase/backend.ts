import {
  collection,
  doc,
  getDoc,
  getDocFromCache,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { deleteObject, getDownloadURL, listAll, ref, uploadBytes } from "firebase/storage";
import type { DiaryBackend } from "../backend/types";
import { decodePage, encodePage } from "../diary/codec";
import type { EntryMeta } from "../diary/types";
import { newId } from "../diary/util";
import { firebase } from "./client";

/*
 * users/{uid}                                       profile + preferences
 * users/{uid}/diaryEntries/{entryId}                date, title, plain text, timestamps
 * users/{uid}/diaryEntries/{entryId}/content/page   text formatting, photos, ink
 */
const userRef = (uid: string) => doc(firebase().db, "users", uid);
const entriesRef = (uid: string) => collection(firebase().db, "users", uid, "diaryEntries");
const entryRef = (uid: string, id: string) => doc(entriesRef(uid), id);
const pageRef = (uid: string, id: string) => doc(entryRef(uid, id), "content", "page");
const imageDir = (uid: string, entryId: string) => `users/${uid}/diaryImages/${entryId}`;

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
      const batch = writeBatch(firebase().db);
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
      const batch = writeBatch(firebase().db);
      batch.delete(pageRef(uid, id));
      batch.delete(entryRef(uid, id));
      await batch.commit();
      try {
        const { items } = await listAll(ref(firebase().storage, imageDir(uid, id)));
        await Promise.all(items.map(deleteObject));
      } catch (e) {
        console.warn("The entry was deleted, but its photos could not be removed", e);
      }
    },

    async uploadImage(uid, entryId, image) {
      const path = `${imageDir(uid, entryId)}/${newId()}`;
      await uploadBytes(ref(firebase().storage, path), image, {
        contentType: image.type,
        cacheControl: "private, max-age=31536000",
      });
      return path;
    },

    imageUrl(_uid, path) {
      let url = urls.get(path);
      if (!url) {
        url = getDownloadURL(ref(firebase().storage, path));
        url.catch(() => urls.delete(path));
        urls.set(path, url);
      }
      return url;
    },
  };
}
