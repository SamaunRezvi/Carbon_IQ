import { ask, evaluate, QUESTIONS, unitById } from "@carbon-iq/assistant";
import type { Metadata } from "next";
import Link from "next/link";
import { Bot, Info, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { evidence } from "@/lib/assistant-evidence";

export const metadata: Metadata = { title: "Auditor assistant" };

const EXAMPLES = [
  "Why is the credit lower than the estimate for WT1P3SP1?",
  "How reliable is the bound at Mirsharai?",
  "Convert 10 tonnes of carbon to CO2",
  "Is the ledger intact? Verify it.",
  "Issue a credit for WT1P3SP1.",
  "Mirsharai সাইটের কভারেজ কত?",
];

const OUTCOME = { answer: "Answer", abstain: "Not known", refuse: "Refused" } as const;
const pct = (v: number | null): string => (v === null ? "none asked" : `${(v * 100).toFixed(0)}%`);

interface Props {
  readonly searchParams: Promise<{ q?: string }>;
}

export default async function AssistantPage({ searchParams }: Props) {
  const { q } = await searchParams;
  const question = q?.trim().slice(0, 500) ?? "";
  const answer = question === "" ? null : ask(question, evidence);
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
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Bot className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Auditor Assistant</h1>
          <p className="mt-2 text-muted-foreground">
            Ask about a plot, a site, the ledger or how the platform works. Every figure comes from
            a read-only lookup, every claim cites its record or passage, and when the evidence is
            missing it says so. It cannot create, change, issue or retire a credit.
          </p>
        </div>
      </div>

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          This version answers from fixed rules and a small set of written passages. No language
          model is connected yet, so it only understands the questions its rules cover. Bangla
          questions are answered for plots, sites and the ledger. The background passages are in
          English and have not yet been reviewed by a second person.
        </p>
      </div>

      <Card className="gap-4 p-6">
        <form method="get" className="flex gap-2">
          <Input
            type="text"
            name="q"
            defaultValue={question}
            maxLength={500}
            placeholder="Ask a question"
            aria-label="Question"
          />
          <Button type="submit">
            <Search /> Ask
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <Link key={e} href={`/assistant?q=${encodeURIComponent(e)}`}>
              <Badge variant="outline" className="h-auto py-1 hover:bg-muted">
                {e}
              </Badge>
            </Link>
          ))}
        </div>
      </Card>

      {answer !== null && (
        <Card className="gap-4 p-6" aria-live="polite">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{OUTCOME[answer.outcome]}</h2>
            <Badge variant="secondary">{answer.language === "bn" ? "Bangla" : "English"}</Badge>
          </div>
          <div className="rounded-lg bg-sidebar p-4 text-sidebar-foreground">
            <p className="whitespace-pre-line">{answer.text}</p>
          </div>
          {answer.blocked !== null && (
            <p className="text-sm text-muted-foreground">
              A draft was blocked by the verify step: {answer.blocked}.
            </p>
          )}
          {answer.citations.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">Cited</h3>
              <ul className="space-y-1 text-sm">
                {answer.citations.map((c) => {
                  const unit = unitById(c);
                  return (
                    <li key={c}>
                      <code className="font-mono">{c}</code>
                      {unit !== undefined && (
                        <span className="text-muted-foreground">
                          {" "}
                          {unit.source}. Reviewer: {unit.reviewer ?? "not yet reviewed"}.
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {answer.trace.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">Lookups made</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tool</TableHead>
                    <TableHead>Arguments</TableHead>
                    <TableHead>Found</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {answer.trace.map((t) => (
                    <TableRow key={`${t.tool}-${t.cite}`}>
                      <TableCell className="font-mono">{t.tool}</TableCell>
                      <TableCell>
                        {Object.entries(t.args)
                          .map(([k, v]) => `${k}=${v}`)
                          .join(", ") || "none"}
                      </TableCell>
                      <TableCell>{t.ok ? "yes" : "no"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      )}

      <section className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Evaluation</h2>
          <p className="mt-2 text-muted-foreground">
            The assistant is scored on {QUESTIONS.length} fixed questions, run against the same data
            as the rest of the site. Failures are listed. The set is meant to grow past this size,
            and targets will be set after more questions are in.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {tiles.map(([label, value]) => (
            <Card key={label} className="gap-1 p-4">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="text-2xl font-bold">{value}</p>
            </Card>
          ))}
        </div>
        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Asked</TableHead>
                <TableHead className="text-right">Correct</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.byCategory.map((c) => (
                <TableRow key={c.category}>
                  <TableCell className="font-medium">{c.category}</TableCell>
                  <TableCell className="text-right">{c.asked}</TableCell>
                  <TableCell className="text-right">{c.correct}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        {failures.length > 0 && (
          <Card className="gap-3 p-6">
            <h3 className="font-semibold">Failed questions</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Question</TableHead>
                  <TableHead>What went wrong</TableHead>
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
          What this does not show: a score on questions nobody has written yet, or on a language
          model, which is not connected. A second reviewer has not yet checked the expected answers.
        </p>
      </section>
    </div>
  );
}
