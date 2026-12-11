import type { Metadata } from "next";
import { ledgerOverview } from "@carbon-iq/db";
import { Dashboard, type LedgerPanel } from "@/components/Dashboard";
import { OUTCOME_TEXT, read } from "@/lib/server/db";

export const metadata: Metadata = { title: "Analytics" };
// The ledger panels read the database on every request, so they are never stale.
export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const outcome = await read((db) => ledgerOverview(db, "main"));
  const ledger: LedgerPanel = outcome.ok
    ? { ok: true, overview: outcome.value }
    : { ok: false, message: OUTCOME_TEXT[outcome.reason] };
  return <Dashboard ledger={ledger} />;
}
