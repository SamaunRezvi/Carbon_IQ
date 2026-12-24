import type { Report } from "@carbon-iq/assistant";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Tr } from "@/lib/messages/workspace";

const pct = (v: number | null): string => (v === null ? "none asked" : `${(v * 100).toFixed(0)}%`);

/** The assistant's score on the fixed question set, with every miss. Shown with the platform checks. */
export function AssistantEvaluation({ report, tr }: { readonly report: Report; readonly tr: Tr }) {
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
    <section
      id="evaluation"
      className="mx-auto max-w-7xl scroll-mt-20 space-y-4 px-4 pb-10 sm:px-6 lg:px-8"
    >
      <div>
        <h2 className="text-xl font-semibold">{tr("Evaluation")}</h2>
        <p className="mt-2 text-muted-foreground">
          {tr(
            "The assistant is scored on {length} fixed questions, run against the same data as the rest of the site. Failures are listed. The set is meant to grow past this size, and targets will be set after more questions are in.",
            { length: report.rows.length },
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
    </section>
  );
}
