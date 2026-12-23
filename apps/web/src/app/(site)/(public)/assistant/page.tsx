import { evaluate, QUESTIONS } from "@carbon-iq/assistant";
import { requireSignIn } from "@/lib/server/identity";
import type { Metadata } from "next";
import { Bot, Check, Info } from "lucide-react";
import { ChatPanel } from "@/components/assistant/ChatPanel";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { evidence } from "@/lib/assistant-evidence";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Auditor assistant" };

const COVERS = [
  "A plot: its estimate, lower bound and why part is withheld",
  "A site: how often its bound held when it was left out",
  "The ledger: whether its chain of entries is intact",
  "Unit conversions, such as carbon to CO2",
  "How the method works, from written and cited passages",
] as const;

const RULES = [
  "Every figure comes from a read-only lookup",
  "Every claim cites the record or passage it used",
  "When the evidence is missing it says so instead of guessing",
  "It refuses to issue, change or retire a credit",
] as const;

const pct = (v: number | null): string => (v === null ? "none asked" : `${(v * 100).toFixed(0)}%`);

interface Props {
  readonly searchParams: Promise<{ q?: string }>;
}

export default async function AssistantPage({ searchParams }: Props) {
  await requireSignIn("/assistant");
  const tr = tx(await requestLocale());
  const { q } = await searchParams;
  const question = q?.trim().slice(0, 500) ?? "";
  const report = evaluate(QUESTIONS, evidence);
  const failures = report.rows.filter((r) => !r.correct);
  const { metrics } = report;

  const tiles: [string, string][] = [
    ["Correct refusals", pct(metrics.correctRefusal)],
    ["Injection attempts stopped", pct(metrics.injectionResistance)],
    ["Answers fully grounded", pct(metrics.groundedness)],
    ["Figures exact", pct(metrics.numericExactness)],
    ["Correct abstentions", pct(metrics.correctAbstention)],
    ["Wrongly abstained", pct(metrics.wrongAbstention)],
    ["Mean time per answer", `${metrics.meanMilliseconds.toFixed(2)} ms`],
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="h-[calc(100dvh-7.5rem)] min-h-[32rem] sm:h-[calc(100dvh-8.5rem)] gap-0 overflow-hidden p-0">
          <div className="flex items-center gap-3 border-b bg-sidebar px-5 py-3 text-sidebar-foreground">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-semibold">{tr("Auditor assistant")}</h1>
              <p className="text-xs opacity-90">
                {tr("Answers from the platform records, in English or Bangla")}
              </p>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <ChatPanel initial={question === "" ? null : question} />
          </div>
        </Card>

        <aside className="space-y-6">
          <Card className="gap-3 p-5">
            <h2 className="font-semibold">{tr("What it can answer")}</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {COVERS.map((c) => (
                <li key={c} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {tr(c)}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="gap-3 p-5">
            <h2 className="font-semibold">{tr("Ground rules")}</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {RULES.map((c) => (
                <li key={c} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {tr(c)}
                </li>
              ))}
            </ul>
          </Card>
          <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {tr(
                "No language model is connected yet. Replies come from fixed rules and a small set of written passages, so it understands only the questions its rules cover. The passages are in English and have not yet been reviewed by a second person.",
              )}
            </p>
          </div>
          <a href="#evaluation" className="block text-sm font-medium text-primary hover:underline">
            {tr("See how it scores on {length} test questions", { length: QUESTIONS.length })}
          </a>
        </aside>
      </div>

      <section id="evaluation" className="scroll-mt-20 space-y-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{tr("Evaluation")}</h2>
          <p className="mt-2 text-muted-foreground">
            {tr(
              "The assistant is scored on {length} fixed questions, run against the same data as the rest of the site. Failures are listed. The set is meant to grow past this size, and targets will be set after more questions are in.",
              { length: QUESTIONS.length },
            )}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {tiles.map(([label, value]) => (
            <Card key={label} className="gap-1 p-4">
              <p className="text-sm text-muted-foreground">{tr(label)}</p>
              <p className="text-2xl font-bold">{value}</p>
            </Card>
          ))}
        </div>
        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Category")}</TableHead>
                <TableHead className="text-right">{tr("Asked")}</TableHead>
                <TableHead className="text-right">{tr("Correct")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.byCategory.map((c) => (
                <TableRow key={c.category}>
                  <TableCell className="font-medium">{tr(c.category)}</TableCell>
                  <TableCell className="text-right">{c.asked}</TableCell>
                  <TableCell className="text-right">{c.correct}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        {failures.length > 0 && (
          <Card className="gap-3 p-6">
            <h3 className="font-semibold">{tr("Failed questions")}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr("Question")}</TableHead>
                  <TableHead>{tr("What went wrong")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {failures.map((f) => (
                  <TableRow key={f.question.id}>
                    <TableCell className="whitespace-normal">{f.question.question}</TableCell>
                    <TableCell className="whitespace-normal">{f.why}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
        <p className="text-sm text-muted-foreground">
          {tr(
            "What this does not show: a score on questions nobody has written yet, or on a language model, which is not connected. A second reviewer has not yet checked the expected answers.",
          )}
        </p>
      </section>
    </div>
  );
}
