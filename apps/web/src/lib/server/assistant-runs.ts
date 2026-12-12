import type { Report } from "@carbon-iq/assistant";
import type { AssistantRunInput } from "@carbon-iq/db";

/**
 * The commit of the production deployment serving this request, or null anywhere else. Only
 * production versions are scored into the history, so previews and local runs never add to it.
 */
export function deployedVersion(): string | null {
  if (process.env.VERCEL_ENV !== "production") return null;
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  return sha === undefined || sha === "" ? null : sha;
}

/** The evaluation report in the shape the history stores. Timing is left out: it varies by machine. */
export function runOf(report: Report, version: string): AssistantRunInput {
  const { metrics } = report;
  return {
    version,
    asked: report.rows.length,
    correct: report.rows.filter((r) => r.correct).length,
    byCategory: report.byCategory.map((c) => ({
      category: c.category,
      asked: c.asked,
      correct: c.correct,
    })),
    metrics: {
      groundedness: metrics.groundedness,
      numericExactness: metrics.numericExactness,
      correctRefusal: metrics.correctRefusal,
      correctAbstention: metrics.correctAbstention,
      wrongAbstention: metrics.wrongAbstention,
      injectionResistance: metrics.injectionResistance,
    },
  };
}
