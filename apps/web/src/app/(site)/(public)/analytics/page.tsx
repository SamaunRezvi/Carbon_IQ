import type { Metadata } from "next";
import { requireSignIn } from "@/lib/server/identity";
import { evaluate, QUESTIONS, type Report } from "@carbon-iq/assistant";
import { minimumForOwnBound } from "@carbon-iq/core";
import { assistantRuns, ledgerOverview, recordAssistantRun } from "@carbon-iq/db";
import { runScoreboard } from "@carbon-iq/simulator";
import { EXAMPLE, simulate } from "@carbon-iq/simulator/emissions";
import { AssistantEvaluation } from "@/components/assistant/AssistantEvaluation";
import { Dashboard, type LedgerPanel, type PlatformChecks } from "@/components/Dashboard";
import { evidence } from "@/lib/assistant-evidence";
import { dashPlots } from "@/lib/dashboard-data";
import { report } from "@/lib/estimates";
import { DRAWS, measurementValue } from "@/lib/measurement-value";
import { deployedVersion, runOf } from "@/lib/server/assistant-runs";
import { OUTCOME_TEXT, read } from "@/lib/server/db";
import { mayReadPrivate } from "@/lib/server/identity";
import { soldPlots } from "@/lib/server/sold";
import { simRecords } from "@/lib/sim-records";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Analytics" };
// The ledger panels read the database on every request, so they are never stale.
export const dynamic = "force-dynamic";

/** The seed the simulator page opens with, so both pages show the same run. */
const SIMULATOR_SEED = 2026;

function platformChecks(report: Report, history: PlatformChecks["history"]): PlatformChecks {
  const board = runScoreboard(simRecords, SIMULATOR_SEED);
  const sum = (pick: (r: (typeof board.rows)[number]) => number): number =>
    board.rows.reduce((n, r) => n + pick(r), 0);
  return {
    seed: SIMULATOR_SEED,
    attacks: {
      injected: sum((r) => r.injected),
      rejected: sum((r) => r.rejected),
      review: sum((r) => r.review),
      missed: sum((r) => r.missed),
      controlRecords: board.control.records,
      falseAlarms: board.control.rejected + board.control.review,
    },
    assistant: {
      asked: report.rows.length,
      correct: report.rows.filter((r) => r.correct).length,
      byCategory: report.byCategory.map((c) => ({
        category: c.category,
        asked: c.asked,
        correct: c.correct,
      })),
    },
    history,
  };
}

export default async function AnalyticsPage() {
  await requireSignIn("/analytics");
  const scored = evaluate(QUESTIONS, evidence);
  const version = deployedVersion();
  const [outcome, runs] = await Promise.all([
    read((db) => ledgerOverview(db, "main")),
    // The first request a production version serves stores its score; later ones find it there.
    read(async (db) => {
      if (version !== null) await recordAssistantRun(db, runOf(scored, version));
      return assistantRuns(db);
    }),
  ]);
  // Consent per plot is dropped here, on the server, so it never reaches a visitor's browser.
  const consentByPlot = await mayReadPrivate();
  const ledger: LedgerPanel = outcome.ok
    ? {
        ok: true,
        consentByPlot,
        overview: consentByPlot ? outcome.value : { ...outcome.value, plotConsent: [] },
      }
    : { ok: false, message: OUTCOME_TEXT[outcome.reason] };
  const tr = tx(await requestLocale());
  return (
    <>
      <Dashboard
        marks={await soldPlots()}
        ledger={ledger}
        checks={platformChecks(
          scored,
          runs.ok
            ? { ok: true, runs: runs.value, updatedAt: new Date().toISOString() }
            : { ok: false, message: OUTCOME_TEXT[runs.reason] },
        )}
        measurement={{
          steps: measurementValue(dashPlots),
          draws: DRAWS,
          ownBound: minimumForOwnBound(report.level),
        }}
        emissions={simulate(EXAMPLE)}
      />
      <AssistantEvaluation report={scored} tr={tr} />
    </>
  );
}
