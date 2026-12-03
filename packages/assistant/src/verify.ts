import type { Draft, KnowledgeUnit, ToolResult } from "./types.js";

const FIGURE = /(?<![A-Za-z\d-])\d[\d,]*(?:\.\d+)?/g;

export const figuresIn = (text: string): string[] =>
  (text.match(FIGURE) ?? []).map((f) => f.replace(/,/g, ""));

export interface Verdict {
  readonly ok: boolean;
  readonly reason: string | null;
}

/**
 * Blocks a draft that has a figure no tool or cited passage produced, no citation, or a citation
 * that does not point at something the assistant actually read.
 */
export function verify(
  draft: Draft,
  question: string,
  trace: readonly ToolResult[],
  units: readonly KnowledgeUnit[],
): Verdict {
  const known = new Set<string>(figuresIn(question));
  const learn = (text: string): void => {
    for (const f of figuresIn(text)) known.add(f);
  };
  for (const result of trace) {
    for (const fact of result.facts) learn(fact.value);
    for (const arg of Object.values(result.args)) learn(arg);
  }
  for (const unit of units) learn(unit.text);

  const stray = figuresIn(draft.text).filter((f) => !known.has(f));
  if (stray.length > 0)
    return { ok: false, reason: `figure not in any tool result: ${stray[0] ?? ""}` };
  if (draft.citations.length === 0) return { ok: false, reason: "no citation" };

  const allowed = new Set<string>([...trace.map((t) => t.cite), ...units.map((u) => u.id)]);
  const unknown = draft.citations.find((c) => !allowed.has(c));
  if (unknown !== undefined) return { ok: false, reason: `citation not read: ${unknown}` };
  return { ok: true, reason: null };
}
