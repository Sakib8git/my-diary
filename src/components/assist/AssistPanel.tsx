"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUi } from "@/store/ui";
import { useDiary } from "@/store/diary";
import { writeParagraphs } from "@/store/writeInto";
import { Drawer } from "../ui/Drawer";
import { MicIcon } from "../ui/icons";
import { LANGUAGE_NAMES } from "./Helpers";
import { useDictation, type VoiceLanguage } from "./useDictation";

type Length = "short" | "full";

/** Kept while the diary is open, so closing the panel by accident loses nothing. */
const draft = { note: "", result: "", language: "bn" as VoiceLanguage, length: "short" as Length };

async function ask(body: { note: string; language: VoiceLanguage; length: Length }, signal: AbortSignal) {
  const { firebaseAuth } = await import("@/lib/firebase/auth");
  const token = await firebaseAuth().currentUser?.getIdToken();
  const reply = await fetch("/api/assist", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token ?? ""}` },
    body: JSON.stringify(body),
    signal,
  });
  const data = (await reply.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!reply.ok || !data.text) throw new Error(data.error ?? "The helper could not answer just now.");
  return data.text;
}

export function AssistPanel({ entryId }: { entryId: string | null }) {
  const [note, setNote] = useState(draft.note);
  const [result, setResult] = useState(draft.result);
  const [language, setLanguage] = useState(draft.language);
  const [length, setLength] = useState(draft.length);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const local = useDiary((s) => s.backend?.kind === "local");

  useEffect(() => {
    Object.assign(draft, { note, result, language, length });
  }, [note, result, language, length]);
  useEffect(() => () => request.current?.abort(), []);

  const onPhrase = useCallback(
    (text: string) => setNote((was) => (was && !/\s$/.test(was) ? `${was} ${text}` : was + text)),
    [],
  );
  const voice = useDictation(onPhrase, setError);
  const close = () => useUi.getState().set({ panel: null });

  const write = async () => {
    voice.stop();
    setBusy(true);
    setError(null);
    request.current?.abort();
    const mine = (request.current = new AbortController());
    try {
      setResult(await ask({ note, language, length }, mine.signal));
    } catch (e) {
      if (mine.signal.aborted) return;
      setError(navigator.onLine ? (e as Error).message : "The writing helper needs an internet connection.");
    } finally {
      if (!mine.signal.aborted) setBusy(false);
    }
  };

  return (
    <Drawer side="right" title="Write with AI" onClose={close}>
      <div className="field">
        <label htmlFor="assist-note">What happened today?</label>
        <div className="note-box">
          <textarea
            id="assist-note"
            value={voice.heard ? `${note}${note ? " " : ""}${voice.heard}` : note}
            readOnly={Boolean(voice.heard)}
            maxLength={4000}
            rows={6}
            placeholder="ajke office e gelam, bikale Nadia r sathe cha…"
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            type="button"
            className={`helper ${voice.listening ? "is-live" : ""}`}
            aria-label={voice.listening ? "Stop speaking" : "Speak your notes"}
            aria-pressed={voice.listening}
            onClick={voice.listening ? voice.stop : voice.start}
          >
            <MicIcon />
          </button>
        </div>
        {voice.listening && (
          <div className="segmented mt-2" role="group" aria-label="Spoken language">
            {LANGUAGE_NAMES.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={voice.language === id} className={voice.language === id ? "is-on" : ""} onClick={() => voice.choose(id)}>
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      <fieldset className="field">
        <legend>Write it in</legend>
        <div className="segmented">
          {LANGUAGE_NAMES.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={language === id} className={language === id ? "is-on" : ""} onClick={() => setLanguage(id)}>
              {name}
            </button>
          ))}
        </div>
        <div className="segmented">
          {(
            [
              ["short", "Short"],
              ["full", "Detailed"],
            ] as const
          ).map(([id, name]) => (
            <button key={id} type="button" aria-pressed={length === id} className={length === id ? "is-on" : ""} onClick={() => setLength(id)}>
              {name}
            </button>
          ))}
        </div>
      </fieldset>
      <button type="button" className="primary-button w-full" disabled={busy || local || !note.trim()} onClick={() => void write()}>
        {busy ? "Writing…" : result ? "Write it again" : "Write it for me"}
      </button>
      {error && (
        <p role="alert" className="assist-error">
          {error}
        </p>
      )}
      {result && (
        <div className="field mt-5">
          <label htmlFor="assist-result">Change anything you like</label>
          <textarea id="assist-result" className="assist-result" value={result} rows={9} onChange={(e) => setResult(e.target.value)} />
          <button
            type="button"
            className="primary-button mt-3 w-full"
            disabled={busy || !result.trim()}
            onClick={() => {
              writeParagraphs(entryId, result);
              Object.assign(draft, { note: "", result: "" });
              setNote("");
              setResult("");
              close();
            }}
          >
            Put it on the page
          </button>
        </div>
      )}
      <p className="hint mt-4 max-w-none">
        {local
          ? "Sign in with Google to use the writing helper."
          : "Only this note is sent, to an AI service called Groq. The rest of your diary stays where it is."}
      </p>
    </Drawer>
  );
}
