import { ask, unitById, UNITS_BN } from "@carbon-iq/assistant";
import { evidence } from "./assistant-evidence";

export const MAX_QUESTION = 500;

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
  /** Which engine wrote the reply. Today only the rule engine exists. */
  readonly engine: "rules";
}

/**
 * The one place a question becomes a reply. A language model will plug in here as the
 * drafter passed to ask(); the lookups and the figure check around it stay the same.
 */
export function reply(question: string, preferred: "en" | "bn" = "en"): Reply {
  const a = ask(question.trim().slice(0, MAX_QUESTION), evidence, undefined, preferred);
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
  };
}
