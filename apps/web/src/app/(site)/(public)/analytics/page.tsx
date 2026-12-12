import type { Metadata } from "next";
import { evaluate, QUESTIONS } from "@carbon-iq/assistant";
import { minimumForOwnBound } from "@carbon-iq/core";
import { ledgerOverview } from "@carbon-iq/db";
import { runScoreboard } from "@carbon-iq/simulator";
import { Dashboard, type LedgerPanel, type PlatformChecks } from "@/components/Dashboard";
import { evidence } from "@/lib/assistant-evidence";
import { dashPlots } from "@/lib/dashboard-data";
import { report } from "@/lib/estimates";
import { DRAWS, measurementValue } from "@/lib/measurement-value";
import { OUTCOME_TEXT, read } from "@/lib/server/db";
import { signedIn } from "@/lib/server/identity";
import { simRecords } from "@/lib/sim-records";

export const metadata: Metadata = { title: "Analytics" };
// The ledger panels read the database on every request, so they are never stale.
export const dynamic = "force-dynamic";

/** The seed the simulator page opens with, so both pages show the same run. */
const SIMULATOR_SEED = 2026;

function platformChecks(): PlatformChecks {
  const board = runScoreboard(simRecords, SIMULATOR_SEED);
  const sum = (pick: (r: (typeof board.rows)[number]) => number): number =>
    board.rows.reduce((n, r) => n + pick(r), 0);
  const report = evaluate(QUESTIONS, evidence);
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
  };
}

export default async function AnalyticsPage() {
  const outcome = await read((db) => ledgerOverview(db, "main"));
  // Consent per plot is dropped here, on the server, so it never reaches a visitor's browser.
  const consentByPlot = signedIn();
  const ledger: LedgerPanel = outcome.ok
    ? {
        ok: true,
        consentByPlot,
        overview: consentByPlot ? outcome.value : { ...outcome.value, plotConsent: [] },
      }
    : { ok: false, message: OUTCOME_TEXT[outcome.reason] };
  return (
    <Dashboard
      ledger={ledger}
      checks={platformChecks()}
      measurement={{
        steps: measurementValue(dashPlots),
        draws: DRAWS,
        ownBound: minimumForOwnBound(report.level),
      }}
    />
  );
}
