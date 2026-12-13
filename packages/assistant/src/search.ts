import { UNITS } from "./knowledge.js";
import type { KnowledgeUnit } from "./types.js";

const STOP = new Set(
  "a about also an and any are as at be by can could do does for from has have how i in is it its just more most of on one or other should so some that the their then there these this those to was what when where which who why will with would you your me my".split(
    " ",
  ),
);

/** Lower-case words with a crude plural and suffix strip, enough to match inflections. */
function stems(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((w) => !STOP.has(w) && w.length > 1)
    .map((w) =>
      w
        .replace(/(ing|ed|es|s)$/, "")
        .replace(/e$/, "")
        .replace(/([a-z])\1$/, "$1"),
    );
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
    const title = new Set(stems(unit.title));
    const body = new Set(stems(unit.text));
    let matched = 0;
    let score = 0;
    for (const word of wanted) {
      const inTitle = title.has(word);
      if (inTitle || body.has(word)) {
        matched += 1;
        score += inTitle ? 2 : 1;
      }
    }
    if (matched >= minMatches) hits.push({ unit, score });
  }
  return hits
    .sort((a, b) => b.score - a.score || a.unit.id.localeCompare(b.unit.id))
    .slice(0, limit);
}
