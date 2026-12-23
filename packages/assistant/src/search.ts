import { UNITS } from "./knowledge.js";
import { UNITS_BN } from "./knowledge-bn.js";
import type { KnowledgeUnit } from "./types.js";

const STOP = new Set(
  "a about also an and any are as at be by can could do does for from has have how i in is it its just more most of on one or other should so some that the their then there these this those to was what when where which who why will with would you your me my".split(
    " ",
  ),
);

// Question words and fillers in Bangla, so a Bangla question is matched on its content words.
const STOP_BN = new Set(
  "কী কি কেন কীভাবে কিভাবে কত কতটা হয় হবে হলে করে করা আর এবং এই ওই সেই যে না তা একটা একটি আমার আমি আপনি আমাদের বলুন বলো সহজ ভাষায় মানে দিয়ে থেকে জন্য কোন কোনো এর এটা এটি ও বা তো কাজ".split(
    " ",
  ),
);

// Words in nearly every passage: they add to the score but cannot make a match on their own.
const COMMON = new Set([
  "carbon",
  "credit",
  "plot",
  "sit",
  "tre",
  "year",
  "কার্বন",
  "ক্রেডিট",
  "প্লট",
  "সাইট",
  "গাছ",
  "বছর",
]);

// One Bangla word for a term the passages spell out in two words or in English.
const SAME_AS_BN: Readonly<Record<string, readonly string[]>> = {
  নিম্নসীমা: ["নিচ", "সীমা", "lower", "bound"],
  সীমা: ["নিম্নসীমা", "bound"],
  খাতা: ["লেজার", "ledger"],
  লেজার: ["খাতা", "ledger"],
};

/** Lower-case words with a crude plural and suffix strip, enough to match inflections. */
function stems(text: string): string[] {
  const english = (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((w) => !STOP.has(w) && w.length > 1)
    .map((w) =>
      w
        .replace(/(ing|ed|es|s)$/, "")
        .replace(/e$/, "")
        .replace(/([a-z])\1$/, "$1"),
    );
  // Bangla words lose a common case or plural ending, so "প্লটের" and "প্লট" match.
  const bangla = (text.match(/[\u0980-\u09FF]+/g) ?? [])
    .filter((w) => !STOP_BN.has(w))
    .map((w) => w.replace(/(গুলো|গুলি|দের|টা|টি|কে|রা|তে|ের|এর|য়|র|ে)$/u, ""))
    .filter((w) => w.length > 1 && !STOP_BN.has(w));
  return [...english, ...bangla, ...bangla.flatMap((w) => SAME_AS_BN[w] ?? [])];
}

export interface Hit {
  readonly unit: KnowledgeUnit;
  readonly score: number;
}

/** At least this many distinct question words must appear in a unit before it counts as relevant. */
export const MIN_MATCHES = 2;

export function searchKnowledge(query: string, limit = 3, minMatches = MIN_MATCHES): Hit[] {
  const wanted = new Set(stems(query));
  const hits: Hit[] = [];
  for (const unit of UNITS) {
    const bn = UNITS_BN[unit.id];
    const title = new Set(stems(`${unit.title} ${bn?.title ?? ""}`));
    const body = new Set(stems(`${unit.text} ${bn?.text ?? ""}`));
    let matched = 0;
    let score = 0;
    let commonCounted = false;
    for (const word of wanted) {
      const inTitle = title.has(word);
      if (inTitle || body.has(word)) {
        // A common word counts once, and only when the passage is about it (it is in the title).
        if (!COMMON.has(word)) matched += 1;
        else if (inTitle && !commonCounted) {
          matched += 1;
          commonCounted = true;
        }
        score += inTitle ? 2 : 1;
      }
    }
    if (matched >= minMatches) hits.push({ unit, score });
  }
  return hits
    .sort((a, b) => b.score - a.score || a.unit.id.localeCompare(b.unit.id))
    .slice(0, limit);
}
