import { UNITS, type KnowledgeUnit } from "@carbon-iq/assistant";
import { apiKeys, pairsFor, rest } from "./llm-pool";

/** Same service and key as the answer model. The embedding model is named in LLM_EMBED_MODEL. */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 15_000;
/** Cosine below this is not offered as a passage. Not calibrated on live vectors yet. */
export const FLOOR = 0.5;

export const embedModel = (): string => (process.env.LLM_EMBED_MODEL ?? "").trim();
export const semanticConfigured = (): boolean => apiKeys().length > 0 && embedModel() !== "";

export type Embed = (
  texts: readonly string[],
  task: "document" | "query",
) => Promise<number[][] | null>;

/** One batch call to the embedding service, on the first key that answers. Null on any failure. */
export const embedTexts: Embed = async (texts, task) => {
  const model = embedModel();
  if (model === "" || texts.length === 0) return null;
  for (const pair of pairsFor([model]).slice(0, 3)) {
    const rows = await embedOnce(pair.key, model, texts, task);
    if (Array.isArray(rows)) return rows;
    rest(pair, rows);
  }
  return null;
};

/** The vectors, or the failing status (null when there was none) so the pair can rest. */
async function embedOnce(
  key: string,
  model: string,
  texts: readonly string[],
  task: "document" | "query",
): Promise<number[][] | number | null> {
  try {
    const response = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:batchEmbedContents`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        requests: texts.map((text) => ({
          model: `models/${model}`,
          content: { parts: [{ text }] },
          taskType: task === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT",
        })),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error("Embedding call failed with status", response.status);
      return response.status;
    }
    const body = (await response.json()) as { embeddings?: { values?: number[] }[] };
    const rows = (body.embeddings ?? []).map((e) => e.values ?? []);
    return rows.length === texts.length && rows.every((r) => r.length > 0) ? rows : null;
  } catch {
    console.error("Embedding call failed");
    return null;
  }
}

export function cosine(a: readonly number[], b: readonly number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

/** Passage vectors are worked out once per server instance and kept in memory. */
let cache: { readonly model: string; readonly vectors: Promise<number[][] | null> } | null = null;

function passageVectors(embed: Embed): Promise<number[][] | null> {
  const model = embedModel();
  const kept = cache;
  if (kept?.model === model) return kept.vectors;
  const vectors = embed(
    UNITS.map((u) => `${u.title}. ${u.text}`),
    "document",
  ).then((v) => {
    // A failed batch is not remembered, so the next question tries again.
    if (v === null) cache = null;
    return v;
  });
  cache = { model, vectors };
  return vectors;
}

export interface Scored {
  readonly unit: KnowledgeUnit;
  readonly score: number;
}

/** Every passage with its cosine to the question, highest first. Null when off or failed. */
export async function rankPassages(
  question: string,
  embed: Embed = embedTexts,
  configured: boolean = semanticConfigured(),
): Promise<Scored[] | null> {
  if (!configured) return null;
  const [passages, query] = await Promise.all([passageVectors(embed), embed([question], "query")]);
  const q = query?.[0];
  if (passages === null || q === undefined) return null;
  return UNITS.map((unit, i) => ({ unit, score: cosine(q, passages[i] ?? []) })).sort(
    (a, b) => b.score - a.score,
  );
}

/**
 * Passages nearest in meaning to the question, in any language the embedding model reads.
 * Empty when the service is off or fails, so the keyword search still stands on its own.
 */
export async function semanticUnits(
  question: string,
  limit = 3,
  embed: Embed = embedTexts,
  configured: boolean = semanticConfigured(),
): Promise<KnowledgeUnit[]> {
  const ranked = await rankPassages(question, embed, configured);
  return (ranked ?? [])
    .filter((h) => h.score >= FLOOR)
    .slice(0, limit)
    .map((h) => h.unit);
}

/** For tests: forget the kept vectors. */
export function resetSemanticCache(): void {
  cache = null;
}
