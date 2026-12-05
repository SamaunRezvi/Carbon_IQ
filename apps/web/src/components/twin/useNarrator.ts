"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Tongue } from "./story";

export interface Narrator {
  /** Which languages this device has a voice for. */
  readonly voices: Readonly<Record<Tongue, boolean>>;
  /** Reads the text aloud and calls done when it finishes or is cut short. */
  speak(text: string, lang: Tongue, done: () => void): void;
  hush(): void;
}

function pick(voices: readonly SpeechSynthesisVoice[], lang: Tongue): SpeechSynthesisVoice | null {
  const own = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang));
  // Neural voices sound far less robotic than the older system ones, so they go first.
  const score = (v: SpeechSynthesisVoice): number =>
    (/natural|neural|online/i.test(v.name) ? 4 : 0) +
    (/google/i.test(v.name) ? 2 : 0) +
    (lang === "bn" ? (/bd/i.test(v.lang) ? 1 : 0) : /gb|in/i.test(v.lang) ? 1 : 0);
  return [...own].sort((a, b) => score(b) - score(a))[0] ?? null;
}

/**
 * Spoken narration through the browser's own voices. Some browsers voice text through their
 * own online service, so only plot figures are read aloud, never anything personal.
 */
export function useNarrator(): Narrator {
  const [list, setList] = useState<readonly SpeechSynthesisVoice[]>([]);
  // Held so the browser does not drop the utterance, and its end event, mid-sentence.
  const current = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const load = (): void => {
      setList(synth.getVoices());
    };
    load();
    synth.addEventListener("voiceschanged", load);
    return () => {
      synth.removeEventListener("voiceschanged", load);
      synth.cancel();
    };
  }, []);

  const chosen = useMemo(() => ({ en: pick(list, "en"), bn: pick(list, "bn") }), [list]);

  const speak = useCallback(
    (text: string, lang: Tongue, done: () => void) => {
      const voice = chosen[lang];
      if (voice === null) {
        done();
        return;
      }
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = lang === "en" ? 0.95 : 0.9;
      const finish = (): void => {
        if (current.current !== u) return;
        current.current = null;
        done();
      };
      u.addEventListener("end", finish);
      u.addEventListener("error", finish);
      current.current = u;
      synth.speak(u);
    },
    [chosen],
  );

  const hush = useCallback(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const voices = useMemo(() => ({ en: chosen.en !== null, bn: chosen.bn !== null }), [chosen]);
  return useMemo(() => ({ voices, speak, hush }), [voices, speak, hush]);
}
