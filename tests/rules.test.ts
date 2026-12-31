/** Needs the emulators: npm run test:rules */
import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, setDoc, Timestamp } from "firebase/firestore";
import { getBytes, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;

const entry = (userId: string, extra = {}) => ({
  userId,
  title: "A day",
  date: "2026-01-01",
  order: 1,
  text: "Hello",
  continues: null,
  createdAt: Timestamp.fromMillis(1000),
  updatedAt: Timestamp.fromMillis(1000),
  rev: "r1",
  ...extra,
});
const page = (userId: string) => ({ userId, elements: "[]", drawing: "", rev: "r1" });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-diary",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
    storage: { rules: readFileSync("storage.rules", "utf8") },
  });
});
afterAll(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/alice"), { displayName: "Alice", preferences: {} });
    await setDoc(doc(db, "users/alice/diaryEntries/e1"), entry("alice"));
    await setDoc(doc(db, "users/alice/diaryEntries/e1/content/page"), page("alice"));
  });
});

describe("the owner", () => {
  it("can read and write their diary", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertSucceeds(getDoc(doc(db, "users/alice")));
    await assertSucceeds(getDocs(collection(db, "users/alice/diaryEntries")));
    await assertSucceeds(setDoc(doc(db, "users/alice/diaryEntries/e2"), entry("alice")));
    await assertSucceeds(setDoc(doc(db, "users/alice/diaryEntries/e2/content/page"), page("alice")));
    await assertSucceeds(deleteDoc(doc(db, "users/alice/diaryEntries/e2")));
  });
  it("cannot store malformed entries or rewrite the creation date", async () => {
    const db = env.authenticatedContext("alice").firestore();
    const at = doc(db, "users/alice/diaryEntries/e1");
    await assertFails(setDoc(at, entry("mallory")));
    await assertFails(setDoc(at, entry("alice", { date: "yesterday" })));
    await assertFails(setDoc(at, entry("alice", { extra: true })));
    await assertFails(setDoc(at, entry("alice", { createdAt: Timestamp.fromMillis(5) })));
  });
});

for (const [who, uid] of [["another user", "mallory"], ["a visitor", null]] as const) {
  describe(who, () => {
    const context = () => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext());
    it("cannot see or touch the diary", async () => {
      const db = context().firestore();
      await assertFails(getDoc(doc(db, "users/alice")));
      await assertFails(getDocs(collection(db, "users")));
      await assertFails(getDocs(collection(db, "users/alice/diaryEntries")));
      await assertFails(getDocs(collectionGroup(db, "diaryEntries")));
      await assertFails(getDoc(doc(db, "users/alice/diaryEntries/e1/content/page")));
      await assertFails(setDoc(doc(db, "users/alice/diaryEntries/e9"), entry("alice")));
      await assertFails(deleteDoc(doc(db, "users/alice/diaryEntries/e1")));
    });
    it("cannot reach the photos", async () => {
      const storage = context().storage();
      const at = ref(storage, "users/alice/diaryImages/e1/p1");
      await assertFails(getBytes(at));
      await assertFails(uploadBytes(at, new Uint8Array([1]), { contentType: "image/webp" }));
    });
  });
}

describe("photos", () => {
  it("accepts the owner's pictures and nothing else", async () => {
    const storage = env.authenticatedContext("alice").storage();
    const at = (n: string) => ref(storage, `users/alice/diaryImages/e1/${n}`);
    await assertSucceeds(uploadBytes(at("ok"), new Uint8Array([1]), { contentType: "image/webp" }));
    await assertFails(uploadBytes(at("bad"), new Uint8Array([1]), { contentType: "text/html" }));
  });
});
