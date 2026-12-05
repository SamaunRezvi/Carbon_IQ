"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Tongue } from "./story";

export interface Narrator {
  /** Which languages this device can read aloud. */
  readonly voices: Readonly<Record<Tongue, boolean>>;
  /**
   * Call straight from the tap that starts the story. Phones only allow speech that begins
   * inside a user gesture, so this opens the way for the lines that follow.
   */
  unlock(): void;
  /** Reads the text aloud and calls done when it finishes or is cut short. */
  speak(text: string, lang: Tongue, done: () => void): void;
  hush(): void;
}

const LANG: Record<Tongue, string> = { en: "en-GB", bn: "bn-BD" };

function pick(voices: readonly SpeechSynthesisVoice[], lang: Tongue): SpeechSynthesisVoice | null {
  const own = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang));
  // Neural voices sound far less robotic than the older system ones, so they go first.
  const score = (v: SpeechSynthesisVoice): number =>
    (/natural|neural|online|enhanced|premium/i.test(v.name) ? 4 : 0) +
    (/google/i.test(v.name) ? 2 : 0) +
    (v.localService ? 1 : 0) +
    (lang === "bn" ? (/bd/i.test(v.lang) ? 1 : 0) : /gb|in/i.test(v.lang) ? 1 : 0);
  return [...own].sort((a, b) => score(b) - score(a))[0] ?? null;
}

/**
 * Chrome stops an utterance after about fifteen seconds, so a line is read sentence by
 * sentence. Bangla sentences end with the dari.
 */
function sentences(text: string): string[] {
  return (text.match(/[^.!?।]+[.!?।]*/g) ?? [text])
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Spoken narration through the browser's own voices. Some browsers voice text through their
 * own online service, so only plot figures are read aloud, never anything personal.
 */
export function useNarrator(): Narrator {
  const [supported, setSupported] = useState(false);
  const [list, setList] = useState<readonly SpeechSynthesisVoice[]>([]);
  // Utterances are held so the browser does not drop them, and their end events, mid-line.
  const queue = useRef<SpeechSynthesisUtterance[]>([]);
  const finish = useRef<(() => void) | null>(null);
  const run = useRef(0);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    setSupported(true);
    const synth = window.speechSynthesis;
    const load = (): void => {
      setList(synth.getVoices());
    };
    load();
    synth.addEventListener("voiceschanged", load);
    // Some phones fill the list late and never say so.
    const timers = [300, 1000, 2500].map((ms) => window.setTimeout(load, ms));
    return () => {
      synth.removeEventListener("voiceschanged", load);
      timers.forEach((t) => {
        window.clearTimeout(t);
      });
      synth.cancel();
    };
  }, []);

  const chosen = useMemo(() => ({ en: pick(list, "en"), bn: pick(list, "bn") }), [list]);
  // A phone that lists no voices still reads English with its default voice. Bangla needs a
  // Bangla voice, or the text would be read wrongly by another language's voice.
  const voices = useMemo(
    () => ({
      en: supported && (chosen.en !== null || list.length === 0),
      bn: supported && chosen.bn !== null,
    }),
    [supported, chosen, list],
  );

  const unlock = useCallback(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.resume();
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    synth.speak(u);
  }, []);

  const hush = useCallback(() => {
    run.current += 1;
    queue.current = [];
    const done = finish.current;
    finish.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    done?.();
  }, []);

  const speak = useCallback(
    (text: string, lang: Tongue, done: () => void) => {
      if (!voices[lang]) {
        done();
        return;
      }
      const synth = window.speechSynthesis;
      const busy = synth.speaking || synth.pending;
      run.current += 1;
      const mine = run.current;
      finish.current = done;
      const voice = chosen[lang];
      const parts = sentences(text).map((s) => {
        const u = new SpeechSynthesisUtterance(s);
        if (voice !== null) u.voice = voice;
        u.lang = voice?.lang ?? LANG[lang];
        u.rate = lang === "en" ? 0.95 : 0.9;
        return u;
      });
      queue.current = parts;
      const end = (): void => {
        if (run.current !== mine) return;
        const d = finish.current;
        finish.current = null;
        queue.current = [];
        d?.();
      };
      const last = parts[parts.length - 1];
      last?.addEventListener("end", end);
      parts.forEach((u) => {
        u.addEventListener("error", (e) => {
          // A line cut short by the next one starting is not a failure of the story.
          if (e.error !== "interrupted" && e.error !== "canceled") end();
        });
      });
      const start = (): void => {
        if (run.current !== mine) return;
        synth.resume();
        parts.forEach((u) => {
          synth.speak(u);
        });
      };
      if (busy) {
        synth.cancel();
        // Android drops a line spoken straight after a cancel, so give it a moment.
        window.setTimeout(start, 120);
      } else {
        start();
      }
      if (last === undefined) end();
    },
    [voices, chosen],
  );

  return useMemo(() => ({ voices, unlock, speak, hush }), [voices, unlock, speak, hush]);
}
