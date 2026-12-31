import { signOut } from "firebase/auth";
import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from "firebase/firestore";
import { firebaseAuth } from "./auth";
import { firebase } from "./client";

/** Signs out and removes the diary's offline copy, unless some of it has yet to be uploaded. */
export async function signOutAndClear() {
  const { db } = firebase();
  const synced = await Promise.race([
    waitForPendingWrites(db).then(() => true),
    new Promise<false>((r) => setTimeout(() => r(false), 3000)),
  ]).catch(() => false);
  await signOut(firebaseAuth());
  try {
    await terminate(db);
    if (synced) await clearIndexedDbPersistence(db);
  } catch (e) {
    console.warn("The offline copy could not be cleared", e);
  }
}
