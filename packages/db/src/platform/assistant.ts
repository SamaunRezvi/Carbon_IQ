import { DomainError } from "@carbon-iq/core";
import type { Db } from "../db.js";

/** Shares over the evaluation set. Null when no question of that kind was asked. */
export interface AssistantMetrics {
  readonly groundedness: number | null;
  readonly numericExactness: number | null;
  readonly correctRefusal: number | null;
  readonly correctAbstention: number | null;
  readonly wrongAbstention: number | null;
  readonly injectionResistance: number | null;
}

export interface AssistantCategoryScore {
  readonly category: string;
  readonly asked: number;
  readonly correct: number;
}

export interface AssistantRunInput {
  /** Commit hash of the deployed version that was scored. */
  readonly version: string;
  readonly asked: number;
  readonly correct: number;
  readonly byCategory: readonly AssistantCategoryScore[];
  readonly metrics: AssistantMetrics;
}

export interface AssistantRun extends AssistantRunInput {
  readonly scoredAt: string;
}

const count = (n: number): boolean => Number.isInteger(n) && n >= 0;

function check(run: AssistantRunInput): void {
  if (!/^[0-9a-f]{7,40}$/.test(run.version))
    throw new DomainError("INVALID_INPUT", "The version must be a commit hash.");
  const parts = [run, ...run.byCategory];
  if (parts.some((p) => !count(p.asked) || !count(p.correct) || p.correct > p.asked))
    throw new DomainError("INVALID_INPUT", "Correct answers must be whole and at most asked.");
  if (run.asked === 0) throw new DomainError("INVALID_INPUT", "No question was asked.");
  const sum = (pick: (c: AssistantCategoryScore) => number): number =>
    run.byCategory.reduce((n, c) => n + pick(c), 0);
  if (sum((c) => c.asked) !== run.asked || sum((c) => c.correct) !== run.correct)
    throw new DomainError("INVALID_INPUT", "Question types must add up to the totals.");
  const shares = Object.values(run.metrics) as (number | null)[];
  if (shares.some((s) => s !== null && !(s >= 0 && s <= 1)))
    throw new DomainError("INVALID_INPUT", "Each metric must be a share from 0 to 1.");
}

/**
 * Stores the score of a deployed version. A version is scored once: a second call for the same
 * version changes nothing and returns false.
 */
export async function recordAssistantRun(db: Db, run: AssistantRunInput): Promise<boolean> {
  check(run);
  const metrics: AssistantMetrics = {
    groundedness: run.metrics.groundedness,
    numericExactness: run.metrics.numericExactness,
    correctRefusal: run.metrics.correctRefusal,
    correctAbstention: run.metrics.correctAbstention,
    wrongAbstention: run.metrics.wrongAbstention,
    injectionResistance: run.metrics.injectionResistance,
  };
  const byCategory = run.byCategory.map(({ category, asked, correct }) => ({
    category,
    asked,
    correct,
  }));
  const { rows } = await db.query<{ version: string }>(
    `INSERT INTO assistant_run (version, asked, correct, by_category, metrics)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
     ON CONFLICT (version) DO NOTHING
     RETURNING version`,
    [run.version, run.asked, run.correct, JSON.stringify(byCategory), JSON.stringify(metrics)],
  );
  return rows.length === 1;
}

/** Every scored version, oldest first. */
export async function assistantRuns(db: Db): Promise<AssistantRun[]> {
  const { rows } = await db.query<{
    version: string;
    scored_at: Date | string;
    asked: number;
    correct: number;
    by_category: AssistantCategoryScore[];
    metrics: AssistantMetrics;
  }>(
    `SELECT version, scored_at, asked, correct, by_category, metrics
     FROM assistant_run ORDER BY scored_at, version`,
  );
  return rows.map((r) => ({
    version: r.version,
    scoredAt: new Date(r.scored_at).toISOString(),
    asked: r.asked,
    correct: r.correct,
    byCategory: r.by_category,
    metrics: r.metrics,
  }));
}
