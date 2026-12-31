import { useEffect, useState } from "react";
import { useDiary } from "@/store/diary";

const known = new Map<string, string>();

/** Resolved addresses are kept so photos appear at once on turning pages. */
export function useImageUrl(path: string) {
  const [result, setResult] = useState<{ path: string; url?: string; failed?: boolean }>();
  useEffect(() => {
    if (known.has(path)) return;
    const { backend, profile } = useDiary.getState();
    if (!backend || !profile) return;
    let live = true;
    backend.imageUrl(profile.uid, path).then(
      (url) => {
        known.set(path, url);
        if (live) setResult({ path, url });
      },
      (e) => {
        console.error("Could not load a photo", e);
        if (live) setResult({ path, failed: true });
      },
    );
    return () => {
      live = false;
    };
  }, [path]);
  const own = result?.path === path ? result : undefined;
  return { url: known.get(path) ?? own?.url, failed: own?.failed ?? false };
}
