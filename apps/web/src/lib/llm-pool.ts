/**
 * Several keys and several models for the language model service, so one key reaching its limit
 * does not stop the assistant. Keys come from LLM_API_KEY, separated by commas; models from
 * LLM_MODEL and then LLM_FALLBACK_MODEL, also comma separated. A key and model pair that answers
 * "too many requests" rests for a while and the next free pair is used. Keys are never logged.
 */

const split = (value: string | undefined): string[] =>
  (value ?? "")
    .split(/[\s,]+/)
    .map((v) => v.trim())
    .filter((v) => v !== "");

export const apiKeys = (): string[] => [...new Set(split(process.env.LLM_API_KEY))];

export const answerModels = (): string[] => [
  ...new Set([...split(process.env.LLM_MODEL), ...split(process.env.LLM_FALLBACK_MODEL)]),
];

/** How long a pair rests after each kind of failure, in milliseconds. */
const REST = { busy: 60_000, refused: 60 * 60_000, failed: 15_000 } as const;
export type Failure = keyof typeof REST;

/** Pairs at rest, by "key index:model", until the time given. Lives as long as the server does. */
const resting = new Map<string, number>();
let turn = 0;

export interface Pair {
  readonly key: string;
  readonly model: string;
  readonly id: string;
}

/**
 * Pairs to try, best first: models in the order set, and for each model the keys starting from
 * a different one on every call, so the load spreads. Resting pairs go last rather than away, in
 * case every pair is resting.
 */
export function pairsFor(models: readonly string[], now = Date.now()): Pair[] {
  const keys = apiKeys();
  if (keys.length === 0) return [];
  const start = turn % keys.length;
  turn += 1;
  const all: Pair[] = [];
  for (const model of models) {
    for (let i = 0; i < keys.length; i += 1) {
      const k = (start + i) % keys.length;
      all.push({ key: keys[k] ?? "", model, id: `${String(k)}:${model}` });
    }
  }
  const free = all.filter((p) => (resting.get(p.id) ?? 0) <= now);
  const tired = all.filter((p) => (resting.get(p.id) ?? 0) > now);
  return [...free, ...tired];
}

/** Rest a pair after it failed. 429 means busy; 401 and 403 mean the key was refused. */
export function rest(pair: Pair, status: number | null, now = Date.now()): void {
  const kind: Failure =
    status === 429 ? "busy" : status === 401 || status === 403 ? "refused" : "failed";
  resting.set(pair.id, now + REST[kind]);
}

/** For tests: forget all resting pairs and start the turn again. */
export function resetPool(): void {
  resting.clear();
  turn = 0;
}

/** True when the text holds any of the keys, so a reply that leaks one is dropped. */
export const holdsKey = (text: string): boolean => apiKeys().some((k) => text.includes(k));
