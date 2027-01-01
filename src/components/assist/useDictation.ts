import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceLanguage = "bn" | "en";
const LOCALES: Record<VoiceLanguage, string> = { bn: "bn-BD", en: "en-US" };
const SAVED = "diary:voice";

/* The parts of the Web Speech API used here; TypeScript does not ship them. */
interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }>;
}

function engine(): (new () => Recognition) | undefined {
  const w = window as unknown as Record<string, new () => Recognition>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const PROBLEMS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it for this site in your browser’s settings.",
  "service-not-allowed": "Voice typing is switched off on this device. Turn on dictation in its settings.",
  "audio-capture": "No microphone was found.",
  network: "Voice typing needs an internet connection.",
  "language-not-supported": "This browser can’t write down that language.",
};

/**
 * Listens until told to stop. Each phrase is its own short session, restarted straight after:
 * long sessions repeat themselves on Android.
 */
export function useDictation(onPhrase: (text: string) => void, onProblem: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [language, setLanguage] = useState<VoiceLanguage>(() =>
    localStorage.getItem(SAVED) === "en" ? "en" : "bn",
  );
  const wanted = useRef(false);
  const session = useRef<Recognition | null>(null);
  const handlers = useRef({ onPhrase, onProblem });
  useEffect(() => {
    handlers.current = { onPhrase, onProblem };
  }, [onPhrase, onProblem]);

  const stop = useCallback(() => {
    wanted.current = false;
    // stop() still delivers the phrase being spoken, unlike abort().
    session.current?.stop();
    setListening(false);
    setHeard("");
  }, []);

  const start = useCallback((to: VoiceLanguage) => {
    const Engine = engine();
    if (!Engine) {
      handlers.current.onProblem("This browser has no voice typing. Chrome, Edge and Safari do.");
      return;
    }
    const old = session.current;
    if (old) {
      old.onend = null;
      old.onresult = null;
      old.abort();
    }
    wanted.current = true;
    let quick = 0;
    const listen = () => {
      const r = new Engine();
      session.current = r;
      r.lang = LOCALES[to];
      r.continuous = false;
      r.interimResults = true;
      const began = Date.now();
      let written = false;
      r.onresult = (e) => {
        const result = e.results[e.results.length - 1];
        const text = result[0].transcript.trim();
        // Android marks unfinished guesses as final, but with no confidence in them.
        const final = result.isFinal && !(result[0].confidence === 0 && /Android/.test(navigator.userAgent));
        if (!final) {
          if (wanted.current) setHeard(text);
          return;
        }
        if (written || !text) return;
        written = true;
        setHeard("");
        handlers.current.onPhrase(text);
      };
      r.onerror = ({ error }) => {
        if (error === "no-speech" || error === "aborted") return;
        wanted.current = false;
        setListening(false);
        setHeard("");
        handlers.current.onProblem(PROBLEMS[error] ?? "Voice typing stopped. Please try again.");
      };
      r.onend = () => {
        if (session.current !== r) return;
        session.current = null;
        if (!wanted.current) return;
        // An engine that keeps giving up at once is not going to start working.
        quick = !written && Date.now() - began < 400 ? quick + 1 : 0;
        if (quick > 4) {
          stop();
          handlers.current.onProblem("Voice typing isn’t working in this browser.");
        } else setTimeout(() => wanted.current && !session.current && listen(), 120);
      };
      try {
        r.start();
      } catch {
        stop();
        handlers.current.onProblem("Voice typing could not start. Please try again.");
      }
    };
    setHeard("");
    setListening(true);
    listen();
  }, [stop]);

  const choose = useCallback(
    (to: VoiceLanguage) => {
      localStorage.setItem(SAVED, to);
      setLanguage(to);
      if (wanted.current) start(to);
    },
    [start],
  );

  useEffect(() => {
    const hide = () => document.hidden && wanted.current && stop();
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      wanted.current = false;
      session.current?.abort();
    };
  }, [stop]);

  return { listening, heard, language, choose, start: () => start(language), stop };
}
