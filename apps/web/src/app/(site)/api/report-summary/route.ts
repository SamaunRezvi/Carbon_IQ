import { checkLedger, takeAssistantQuota, verifyAudit } from "@carbon-iq/db";
import {
  callModelUntil,
  dailyLimit,
  draftWithModel,
  modelConfigured,
  REPLY_BUDGET_MS,
} from "@/lib/assistant-llm";
import { percent, report } from "@/lib/estimates";
import { reviewQueue } from "@/lib/review-queue";
import { read, database } from "@/lib/server/db";
import { isSignedIn } from "@/lib/server/identity";
import { sessionAccount } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const ASK =
  "Write a short plain summary of the state of this platform for an auditor, in 5 to 7 sentences in English. Say what is intact, what the model results are, which sites fall short of the target, and what should be checked first. Use only the DATA.";

/**
 * A draft summary of the audit report written by the language model from the same figures the
 * report prints. Every number it writes must be in those figures, or the draft is thrown away.
 */
export async function POST(): Promise<Response> {
  if (!(await isSignedIn())) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!modelConfigured())
    return Response.json(
      { error: "A draft cannot be written right now. Try again later." },
      { status: 503 },
    );
  const account = await sessionAccount();
  const db = database();
  if (db !== null && account !== null) {
    try {
      if (!(await takeAssistantQuota(db, account.id, dailyLimit())).allowed)
        return Response.json(
          { error: "You have used today's drafts. Try again tomorrow." },
          { status: 429 },
        );
    } catch {
      return Response.json(
        { error: "A draft cannot be written right now. Try again later." },
        { status: 503 },
      );
    }
  }
  const outcome = await read(async (q) => ({
    main: await checkLedger(q, "main"),
    sandbox: await checkLedger(q, "sandbox"),
    audit: await verifyAudit(q),
  }));
  const queue = reviewQueue();
  const short = report.sites.filter((s) => s.coverage < report.level);
  const facts = [
    ...(outcome.ok
      ? [
          `Main ledger: ${String(outcome.value.main.entries)} entries, chain ${outcome.value.main.verification.valid ? "intact" : "broken"}`,
          `Sandbox ledger: ${String(outcome.value.sandbox.entries)} entries, chain ${outcome.value.sandbox.verification.valid ? "intact" : "broken"}`,
          `Audit log: ${String(outcome.value.audit.entries)} entries, chain ${outcome.value.audit.valid ? "intact" : "broken"}`,
        ]
      : ["The database could not be read, so ledger integrity is not known."]),
    `Plots modelled: ${String(report.overall.plots)} at ${String(report.overall.sites)} sites`,
    `Lower bound held for ${percent(report.overall.coverage)} of plots against a target of ${percent(report.level)}`,
    `Typical share withheld: ${percent(report.overall.medianHaircut)}`,
    `Sites below the target: ${short.map((s) => `${s.site} (${percent(s.coverage)})`).join(", ") || "none"}`,
    `Registered records flagged for review: ${String(queue.entries.length)} of ${String(queue.total)}`,
  ];
  const text = await draftWithModel(
    ASK,
    { facts, passages: [] },
    callModelUntil(Date.now() + REPLY_BUDGET_MS),
    process.env.LLM_API_KEY ?? "",
  );
  if (text === null)
    return Response.json(
      { error: "A draft cannot be written right now. Try again later." },
      { status: 502 },
    );
  return Response.json({ text, facts });
}
