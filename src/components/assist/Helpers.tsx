"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useRef } from "react";
import { useUi } from "@/store/ui";
import { writeWords } from "@/store/writeInto";
import { MicIcon, SparkIcon } from "../ui/icons";
import { useDictation, type VoiceLanguage } from "./useDictation";

export const LANGUAGE_NAMES: [VoiceLanguage, string][] = [
  ["bn", "বাংলা"],
  ["en", "English"],
];

/** Voice typing straight on to the page, and the door to the writing helper. */
export function Helpers({ entryId }: { entryId: string | null }) {
  const notify = useUi((s) => s.notify);
  const target = useRef<string | null>(null);
  const onPhrase = useCallback((text: string) => {
    target.current = writeWords(target.current, text) ?? target.current;
  }, []);
  const voice = useDictation(onPhrase, notify);

  return (
    <div className="helpers" data-keep-editor>
      <AnimatePresence>
        {voice.listening && (
          <motion.div
            className="voice-card"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <p className="voice-heard" aria-live="polite">
              {voice.heard || (voice.language === "bn" ? "বলুন, আমি লিখছি…" : "Speak, I’m writing…")}
            </p>
            <div className="segmented" role="group" aria-label="Spoken language">
              {LANGUAGE_NAMES.map(([id, name]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={voice.language === id}
                  className={voice.language === id ? "is-on" : ""}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => voice.choose(id)}
                >
                  {name}
                </button>
              ))}
            </div>
            <p className="hint">Your browser’s speech service turns your voice into text.</p>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        className={`helper ${voice.listening ? "is-live" : ""}`}
        aria-label={voice.listening ? "Stop voice typing" : "Voice typing"}
        aria-pressed={voice.listening}
        title={voice.listening ? "Stop" : "Voice typing"}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (voice.listening) return voice.stop();
          target.current = entryId;
          useUi.getState().set({ mode: "write" });
          voice.start();
        }}
      >
        <MicIcon />
      </button>
      <button
        type="button"
        className="helper"
        aria-label="Write with AI"
        title="Write with AI"
        onClick={() => {
          voice.stop();
          useUi.getState().set({ panel: "assist" });
        }}
      >
        <SparkIcon />
      </button>
    </div>
  );
}
