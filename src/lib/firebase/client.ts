import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { firebaseApp } from "./app";
import { emulated } from "./config";

let db: Firestore | null = null;

/** The database. Loaded with the diary, never on the sign-in page. */
export function database(): Firestore {
  if (db) return db;
  // The on-disk cache keeps the diary readable and writable without a connection.
  db = initializeFirestore(firebaseApp(), {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (emulated) connectFirestoreEmulator(db, "127.0.0.1", 8080);
  return db;
}
