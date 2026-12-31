"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "./auth/AuthProvider";

const Waiting = () => <p className="waiting">Fetching your diary…</p>;

const DiaryRoom = dynamic(() => import("./DiaryRoom").then((m) => m.DiaryRoom), {
  ssr: false,
  loading: Waiting,
});

/** Nothing of the diary is loaded until somebody is signed in. */
export function DiaryGate() {
  const { status, profile } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (status === "signed-out") router.replace("/");
  }, [status, router]);
  if (status !== "signed-in" || !profile) return <Waiting />;
  return <DiaryRoom key={profile.uid} profile={profile} />;
}
