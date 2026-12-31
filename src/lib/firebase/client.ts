import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";
import { firebaseApp } from "./app";
import { emulated } from "./config";

export interface FirebaseData {
  db: Firestore;
  storage: FirebaseStorage;
}

let services: FirebaseData | null = null;

/** The database and file storage. Loaded with the diary, never on the sign-in page. */
export function firebase(): FirebaseData {
  if (services) return services;
  const app = firebaseApp();
  // The on-disk cache keeps the diary readable and writable without a connection.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const storage = getStorage(app);
  storage.maxUploadRetryTime = 20_000;
  if (emulated) {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
    connectStorageEmulator(storage, "127.0.0.1", 9199);
  }
  services = { db, storage };
  return services;
}
