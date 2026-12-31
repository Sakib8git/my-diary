/** Needs the emulators: npm run test:rules */
import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { Bytes, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, setDoc, Timestamp } from "firebase/firestore";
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

const photo = (userId: string, extra = {}) => ({
  userId,
  type: "image/webp",
  data: Bytes.fromUint8Array(new Uint8Array([1])),
  ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-diary",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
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
      const at = doc(context().firestore(), "users/alice/diaryEntries/e1/images/p1");
      await assertFails(getDoc(at));
      await assertFails(setDoc(at, photo("alice")));
    });
  });
}

describe("photos", () => {
  it("accepts the owner's small pictures and nothing else", async () => {
    const db = env.authenticatedContext("alice").firestore();
    const at = (id: string) => doc(db, `users/alice/diaryEntries/e1/images/${id}`);
    await assertSucceeds(setDoc(at("ok"), photo("alice")));
    await assertFails(setDoc(at("html"), photo("alice", { type: "text/html" })));
    await assertFails(setDoc(at("other"), photo("mallory")));
    await assertFails(setDoc(at("big"), photo("alice", { data: Bytes.fromUint8Array(new Uint8Array(950_000)) })));
  });
});
