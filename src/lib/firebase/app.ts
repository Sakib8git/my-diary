import { getApp, getApps, initializeApp } from "firebase/app";
import { firebaseConfig, isFirebaseConfigured } from "./config";

export function firebaseApp() {
  if (!isFirebaseConfigured) throw new Error("Firebase is not configured. See .env.example.");
  return getApps().length ? getApp() : initializeApp(firebaseConfig);
}
