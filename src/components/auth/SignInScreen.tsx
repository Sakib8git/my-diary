"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isFirebaseConfigured } from "@/lib/firebase/client";
import { RIBBONS } from "@/lib/diary/constants";
import { COVER_H, COVER_W, CoverFace } from "../book/Cover";
import { useAuth } from "./AuthProvider";

const GoogleMark = () => (
  <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.600l6.8-6.800C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.200l7.9 6.200C12.4 13.7 17.7 9.5 24 9.500z" />
    <path fill="#4285F4" d="M46.5 24.500c0-1.6-.1-3.1-.4-4.500H24v9h12.700c-.6 3-2.3 5.5-4.8 7.200l7.7 6c4.5-4.2 6.9-10.3 6.9-17.700z" />
    <path fill="#FBBC05" d="M10.5 28.600a14.5 14.5 0 0 1 0-9.200l-7.9-6.200a24 24 0 0 0 0 21.600l7.9-6.200z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.800l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.900l-7.9 6.200C6.5 42.6 14.6 48 24 48z" />
  </svg>
);

export function SignInScreen() {
  const { status, signIn, startLocally } = useAuth();
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "signed-in") router.replace("/diary");
  }, [status, router]);

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const ribbon = RIBBONS.burgundy;
  return (
    <main className="signin">
      <motion.div
        className="signin-book"
        initial={{ opacity: 0, y: 26, rotate: -5 }}
        animate={{ opacity: 1, y: 0, rotate: -3 }}
        transition={{ duration: 1, ease: [0.2, 0.7, 0.2, 1] }}
        aria-hidden
      >
        <div className="signin-pages" />
        <span
          className="signin-ribbon"
          style={{ backgroundImage: `var(--weave), linear-gradient(90deg, ${ribbon.dark}, ${ribbon.light} 40%, ${ribbon.base} 60%, ${ribbon.dark})` }}
        />
        <div className="signin-cover" style={{ width: COVER_W, height: COVER_H }}>
          <CoverFace title="My Diary" color="brown" />
        </div>
      </motion.div>

      <motion.section
        className="signin-note"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.25 }}
      >
        <h1>{!isFirebaseConfigured ? "Your diary" : joining ? "Start your diary" : "Welcome back"}</h1>
        <p>
          {joining || !isFirebaseConfigured
            ? "Choose a cover, pick up a pen and write the first page."
            : "Your pages are just as you left them."}
        </p>
        {isFirebaseConfigured ? (
          <>
            <button type="button" className="google-button" disabled={busy || status !== "signed-out"} onClick={() => void go()}>
              <GoogleMark />
              {busy ? "Waiting for Google…" : joining ? "Sign up with Google" : "Sign in with Google"}
            </button>
            {error && (
              <p role="alert" className="signin-error">
                {error}
              </p>
            )}
            <button type="button" className="text-button" onClick={() => setJoining((j) => !j)}>
              {joining ? "I already have a diary" : "I’m new here"}
            </button>
          </>
        ) : (
          <>
            <p className="signin-setup">
              Google sign-in needs a Firebase project. Copy <code>.env.example</code> to{" "}
              <code>.env.local</code>, fill it in and restart. The README has the steps.
            </p>
            <button type="button" className="google-button" disabled={status === "loading"} onClick={startLocally}>
              Try it on this device
            </button>
          </>
        )}
        <p className="hint">Only you can open your diary.</p>
      </motion.section>
    </main>
  );
}
