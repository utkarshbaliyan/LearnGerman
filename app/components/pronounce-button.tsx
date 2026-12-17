"use client";

import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";

import { speakGerman, stopVocabularyAudio } from "@/app/lib/vocabulary-audio";

type PronounceButtonProps = {
  text: string;
  label?: string;
  showText?: boolean;
  className?: string;
};

/** Plays German text with the browser voice. Recorded vocabulary audio lives in playVocabularyWord. */
export function PronounceButton({ text, label, showText = false, className }: PronounceButtonProps) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => () => stopVocabularyAudio(), []);

  function listen() {
    setSpeaking(true);
    stopVocabularyAudio();
    void speakGerman(text).then((ok) => {
      if (!ok) setSpeaking(false);
    }).finally(() => setSpeaking(false));
  }

  return <button
    type="button"
    className={`pronounce-button${showText ? " has-text" : ""}${speaking ? " is-speaking" : ""}${className ? ` ${className}` : ""}`}
    onClick={listen}
    aria-label={label ?? `Listen in German: ${text}`}
    aria-pressed={speaking}
    title="Listen in German"
  >
    <Volume2 aria-hidden="true" />
    {showText && <span>{speaking ? "Playing…" : "Listen"}</span>}
  </button>;
}
