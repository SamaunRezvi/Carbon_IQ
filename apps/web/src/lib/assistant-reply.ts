import { ask, unitById, UNITS_BN, type Answer } from "@carbon-iq/assistant";
import type { KnowledgeUnit } from "@carbon-iq/assistant";
import { chartsFor, type ReplyChart } from "./assistant-charts";
import { evidence } from "./assistant-evidence";
import {
  callModel,
  draftWithModel,
  modelConfigured,
  type Generate,
  type Grounding,
} from "./assistant-llm";
import { semanticUnits } from "./semantic";

export const MAX_QUESTION = 500;
/** How many earlier questions are given to the model for context. */
export const MAX_HISTORY = 3;

export interface Reply {
  readonly outcome: "answer" | "abstain" | "refuse";
  readonly language: "en" | "bn";
  readonly text: string;
  readonly sources: readonly {
    readonly id: string;
    readonly title: string | null;
    readonly source: string | null;
    readonly reviewed: boolean;
  }[];
  readonly lookups: readonly {
    readonly tool: string;
    readonly args: string;
    readonly found: boolean;
  }[];
  readonly blocked: string | null;
  /** Who wrote the reply: the rule engine, or a language model working from the same lookups. */
  readonly engine: "rules" | "model";
  /** True when the reply is a general explanation and not from the survey records. */
  readonly general: boolean;
  /** Why the model was not used, when the person should know. */
  readonly notice: "limit" | "unavailable" | null;
  /** Charts of the figures the lookups returned; built here, never written by the model. */
  readonly charts: readonly ReplyChart[];
}

function toReply(a: Answer, over: Partial<Reply> = {}): Reply {
  return {
    outcome: a.outcome,
    language: a.language,
    text: a.text,
    sources: a.citations.map((id) => {
      const unit = unitById(id);
      return {
        id,
        title: (a.language === "bn" ? UNITS_BN[id]?.title : undefined) ?? unit?.title ?? null,
        source: unit?.source ?? null,
        reviewed: unit !== undefined && unit.reviewer !== null,
      };
    }),
    lookups: a.trace.map((t) => ({
      tool: t.tool,
      args:
        Object.entries(t.args)
          .map(([k, v]) => `${k}=${v}`)
          .join(", ") || "none",
      found: t.ok,
    })),
    blocked: a.blocked,
    engine: "rules",
    general: false,
    notice: null,
    charts: a.outcome === "answer" ? chartsFor(a.trace, evidence) : [],
    ...over,
  };
}

/** The rule engine alone: cited lookups, no model. Used for the checks and as the fallback. */
export function reply(question: string, preferred: "en" | "bn" = "en"): Reply {
  return toReply(ask(question.trim().slice(0, MAX_QUESTION), evidence, undefined, preferred));
}

/**
 * The reply a person gets. The rule engine looks things up first; a language model then writes
 * the answer from those lookups and the site guide, in the person's language and in plain
 * words. Every number it writes must come from the lookups or the guide. If the model is off,
 * over the daily limit, fails, or writes a number nobody gave it, the rule engine's answer is
 * returned, so the assistant never goes silent and never invents a figure.
 */
export async function replyWithModel(
  question: string,
  preferred: "en" | "bn",
  /** Takes one reply from the person's daily allowance; false when it is used up. */
  allow: () => Promise<boolean>,
  generate: Generate = callModel,
  /** The person's own earlier questions in this chat, oldest first. Their answers are not sent. */
  history: readonly string[] = [],
  /** Passages nearest in meaning to the question; empty when the embedding service is off. */
  nearest: (question: string) => Promise<KnowledgeUnit[]> = (x) => semanticUnits(x),
): Promise<Reply> {
  const q = question.trim().slice(0, MAX_QUESTION);
  const earlier = history.slice(-MAX_HISTORY).map((h) => h.trim().slice(0, MAX_QUESTION));
  let base = ask(q, evidence, undefined, preferred);
  // A short follow-up such as "and for Hatiya?" finds nothing alone: try it after the last question.
  const last = earlier[earlier.length - 1];
  if (last !== undefined && !base.trace.some((t) => t.ok) && base.outcome !== "refuse") {
    const joined = ask(`${last} ${q}`.slice(0, MAX_QUESTION * 2), evidence, undefined, preferred);
    if (joined.trace.some((t) => t.ok)) base = joined;
  }
  const plain = toReply(base);
  // A request to change something, or an attempt to bend the rules, is answered by the rules.
  if (base.outcome === "refuse" || !modelConfigured()) return plain;
  if (!(await allow())) return { ...plain, notice: "limit" };
  const known = new Set(base.units.map((u) => u.id));
  const extra = (await nearest(q)).filter((u) => !known.has(u.id));
  const grounding: Grounding = {
    facts: base.trace
      .filter((t) => t.ok)
      .flatMap((t) => t.facts.map((f) => `${t.cite} ${f.label}: ${f.value}`)),
    passages: [...base.units, ...extra].map((u) => `${u.id} ${u.title}: ${u.text}`),
  };
  const text = await draftWithModel(q, grounding, generate, process.env.LLM_API_KEY ?? "", earlier);
  if (text === null) return { ...plain, notice: "unavailable" };
  const fromRecords = grounding.facts.length > 0 || grounding.passages.length > 0;
  const shown = toReply({ ...base, citations: [...base.citations, ...extra.map((u) => u.id)] });
  return toReply(base, {
    sources: shown.sources,
    outcome: "answer",
    text,
    engine: "model",
    general: !fromRecords,
    blocked: null,
  });
}
