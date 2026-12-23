import { evaluate, QUESTIONS } from "@carbon-iq/assistant";
import { runScoreboard } from "@carbon-iq/simulator";
import type { Metadata } from "next";
import Link from "next/link";
import { Bot, Brain, ShieldAlert } from "lucide-react";
import { BasisBadge } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import { evidence } from "@/lib/assistant-evidence";
import { percent, report } from "@/lib/estimates";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";
import { simRecords } from "@/lib/sim-records";

export const metadata: Metadata = { title: "AI in C6·BD" };

const pct = (value: number | null): string => (value === null ? "none asked" : percent(value));

export default async function AiPage() {
  const tr = tx(await requestLocale());
  const board = runScoreboard(simRecords, 2026);
  const injected = board.rows.reduce((a, r) => a + r.injected, 0);
  const rejected = board.rows.reduce((a, r) => a + r.rejected, 0);
  const flagged = board.rows.reduce((a, r) => a + r.review, 0);
  const missed = board.rows.reduce((a, r) => a + r.missed, 0);
  const share = (part: number): string => percent(part / injected);
  const assistant = evaluate(QUESTIONS, evidence).metrics;
  const short = report.sites.filter((s) => s.coverage < report.level).length;

  const working = [
    {
      key: "estimate",
      icon: Brain,
      basis: "Estimated",
      name: "Plot estimate model",
      kind: "Machine learning: random forest with conformal lower bounds",
      what: "Gives every surveyed plot an estimate of its stand structure and a lower bound. A credit would rest on the lower bound only, so the estimate is never counted in full. Each plot also shows how far stand age, tidal position and place pushed its estimate up or down.",
      where: { href: "/estimates", label: "Estimates and reliability" },
      check: tr(
        "Tested with each site left out. The lower bound held for {coverage} of the plots against a target of {level}. {short} of {sites} sites are below the target, and for them the platform asks for measured plots first.",
        {
          coverage: percent(report.overall.coverage),
          level: percent(report.level),
          short,
          sites: report.overall.sites,
        },
      ),
    },
    {
      key: "fraud",
      icon: ShieldAlert,
      basis: "Simulated",
      name: "Fraud detection on submitted plots",
      kind: "Machine learning: isolation forest, with rule checks and the model's own estimate",
      what: "Every submitted plot record is compared with the model's estimate, with its two nearest subplots and with its site, besides checks of range, dates, duplicates and position. Suspicious records go to a person to review, and auditors see the flagged registered records on a Records to review page.",
      where: { href: "/simulator", label: "Attack simulator (sign in)" },
      check: tr(
        "Against {injected} simulated attacks (seed 2026): {rejected} rejected, {flagged} flagged for review and {missed} missed. The attacks are ours, so this is a test against simulated fraud, not against real fraud.",
        {
          injected: injected.toLocaleString("en"),
          rejected: share(rejected),
          flagged: share(flagged),
          missed: share(missed),
        },
      ),
    },
    {
      key: "assistant",
      icon: Bot,
      basis: null,
      name: "Assistant",
      kind: "Language model with read-only lookups and a verification step",
      what: "A router plans lookups on the live records and the written passages. Passages are found by keywords and by meaning, so a question in Bangla also finds the English passage it is about. The model then writes the answer in English or Bangla from what the lookups returned. A verification step blocks any answer with a figure no lookup produced, with no citation, or citing something that was not read. It cannot issue, change or retire a credit.",
      where: { href: "/assistant", label: "Assistant (sign in)" },
      check: tr(
        "{count} test questions. Of the answered ones, {grounded} trace every figure and citation to a lookup or passage. Write requests were refused {refused} of the time, and prompt injection attempts resisted {injection} of the time.",
        {
          count: QUESTIONS.length,
          grounded: pct(assistant.groundedness),
          refused: pct(assistant.correctRefusal),
          injection: pct(assistant.injectionResistance),
        },
      ),
    },
  ] as const;

  const plain = [
    "Ledger: a SHA-256 hash chain. It shows that a record was not changed afterwards. It does not show that the reading was true.",
    "Biomass and soil carbon of the plot twin: published equations applied to the surveyed stems, with each source named. Biomass and soil carbon are never added together.",
    "Emission simulator: published emission factors with their ranges, sampled 5,000 times. It also works out the mangrove area that would balance the emissions.",
    "Carbon forecast: the published regional growth curve applied to the measured stems of each plot, with the prototype credit at the site's lower bound up to 20 years ahead. It is a formula, not a trained model.",
    "Microalgae calculator: dry biomass times its carbon share times 44/12, from numbers the user enters. It has no microalgae data of its own.",
    "Field plan to open held-back sites: how many plots an auditor must measure at each site the model is not yet reliable for, worked out by recalibrating the lower bound on repeated draws of the surveyed plots.",
    "Storm exposure: storms whose reported wind radii reached each site since 2001, from the international best-track record. It is a count of measured storms, not a model, and it does not set a buffer share.",
    "Re-measure check: a plot an auditor measured again is compared with its first survey and with the growth curve, less the site's withheld share. It is a rule, not a trained model.",
    "Station checks: rules for impossible values, sudden jumps, flat lines and missing or expired calibration. The stations in the demo are simulated.",
  ] as const;

  const planned = [
    "Retrieval by meaning reads only the written passages, not the source papers themselves, and its similarity floor has not yet been tuned on a set of recorded questions.",
  ] as const;

  const notClaimed = [
    "Carbon figures from satellite images. The satellite layers were tested and did not improve the estimates, so they are map context only.",
    "Real field sensors. The stations are simulated and labelled so.",
  ] as const;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{tr("AI in C6·BD")}</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "What is machine learning here, what is a language model, what is plain rules, and how each part was checked. The figures on this page are worked out from the same data as the pages they point to.",
          )}
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{tr("Working now")}</h2>
        {working.map((item) => (
          <Card key={item.key} className="gap-3 p-6">
            <div className="flex flex-wrap items-center gap-3">
              <item.icon className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold">{tr(item.name)}</h3>
              {item.basis !== null && <BasisBadge basis={item.basis} />}
            </div>
            <p className="text-sm font-medium text-primary">{tr(item.kind)}</p>
            <p className="text-sm">{tr(item.what)}</p>
            <p className="text-sm text-muted-foreground">{item.check}</p>
            <p className="text-sm">
              <Link href={item.where.href} className="text-primary underline">
                {tr(item.where.label)}
              </Link>
            </p>
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{tr("Not machine learning")}</h2>
        <p className="text-sm text-muted-foreground">
          {tr(
            "These parts matter but are formulas, rules or hashes. They are listed so nothing is oversold.",
          )}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {plain.map((line) => (
            <li key={line}>{tr(line)}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{tr("Planned, not built yet")}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {planned.map((line) => (
            <li key={line}>{tr(line)}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{tr("Not claimed")}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {notClaimed.map((line) => (
            <li key={line}>{tr(line)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
