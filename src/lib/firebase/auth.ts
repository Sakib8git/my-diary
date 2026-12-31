import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
} from "firebase/auth";
import type { UserProfile } from "../diary/types";
import { firebaseApp } from "./app";
import { emulated } from "./config";

let instance: Auth | null = null;

export function firebaseAuth(): Auth {
  if (instance) return instance;
  instance = getAuth(firebaseApp());
  if (emulated) connectAuthEmulator(instance, "http://127.0.0.1:9099", { disableWarnings: true });
  return instance;
}

export function watchUser(onUser: (profile: UserProfile | null) => void) {
  return onAuthStateChanged(firebaseAuth(), (user) =>
    onUser(
      user && {
        uid: user.uid,
        displayName: user.displayName ?? "",
        email: user.email ?? "",
        photoURL: user.photoURL ?? "",
      },
    ),
  );
}

const MESSAGES: Record<string, string> = {
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/network-request-failed": "Google can’t be reached. Check your connection and try again.",
  "auth/unauthorized-domain":
    "This address isn’t allowed to sign in yet. Add it under Authentication › Settings › Authorised domains in Firebase.",
  "auth/operation-not-allowed":
    "Google sign-in is switched off. Turn it on under Authentication › Sign-in method in Firebase.",
  "auth/configuration-not-found":
    "Authentication hasn’t been set up in this Firebase project yet. Open Authentication in the console and press Get started.",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.":
    "The Firebase API key in .env.local isn’t valid.",
};

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(firebaseAuth(), provider);
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    // Closing the window is a choice, not an error.
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
    console.error("Sign-in failed", e);
    throw new Error(MESSAGES[code] ?? "Signing in didn’t work. Please try again.");
  }
}
