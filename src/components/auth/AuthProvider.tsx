"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { UserProfile } from "@/lib/diary/types";
import { isFirebaseConfigured } from "@/lib/firebase/config";

type Status = "loading" | "signed-out" | "signed-in";

interface AuthValue {
  status: Status;
  profile: UserProfile | null;
  signIn: () => Promise<void>;
  /** Only offered while Firebase has not been configured. */
  startLocally: () => void;
  signOut: () => Promise<void>;
}

const Context = createContext<AuthValue | null>(null);
const LOCAL_KEY = "diary:local";
const LOCAL_PROFILE: UserProfile = { uid: "local", displayName: "", email: "", photoURL: "" };

export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error("useAuth needs an AuthProvider above it");
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ status: Status; profile: UserProfile | null }>({
    status: "loading",
    profile: null,
  });

  useEffect(() => {
    if (!isFirebaseConfigured) {
      const local = localStorage.getItem(LOCAL_KEY) === "1";
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
      setState(
        local
          ? { status: "signed-in", profile: LOCAL_PROFILE }
          : { status: "signed-out", profile: null },
      );
      return;
    }
    let stop = () => {};
    let live = true;
    void import("@/lib/firebase/auth").then(({ watchUser }) => {
      if (!live) return;
      stop = watchUser((profile) =>
        setState({ status: profile ? "signed-in" : "signed-out", profile }),
      );
    });
    return () => {
      live = false;
      stop();
    };
  }, []);

  const signIn = useCallback(async () => {
    const { signInWithGoogle } = await import("@/lib/firebase/auth");
    await signInWithGoogle();
  }, []);

  const startLocally = useCallback(() => {
    localStorage.setItem(LOCAL_KEY, "1");
    setState({ status: "signed-in", profile: LOCAL_PROFILE });
  }, []);

  const signOut = useCallback(async () => {
    const { closeSession, flush } = await import("@/store/diary");
    // A save cannot finish offline; the draft kept on this device covers that case.
    await Promise.race([flush(), new Promise((r) => setTimeout(r, 4000))]);
    closeSession();
    if (isFirebaseConfigured) {
      const { signOutAndClear } = await import("@/lib/firebase/signOut");
      await signOutAndClear();
    } else {
      localStorage.removeItem(LOCAL_KEY);
    }
    // A full reload also drops the diary from memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }, []);

  const value = useMemo(
    () => ({ ...state, signIn, startLocally, signOut }),
    [state, signIn, startLocally, signOut],
  );
  return <Context value={value}>{children}</Context>;
}
