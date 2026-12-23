import { searchKnowledge } from "@carbon-iq/assistant";
import { notFound } from "next/navigation";
import { SearchCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { tx } from "@/lib/messages/workspace";
import { FLOOR, rankPassages, semanticConfigured } from "@/lib/semantic";
import { requireWorkspace } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";

export const dynamic = "force-dynamic";

interface Props {
  readonly params: Promise<{ role: string }>;
  readonly searchParams: Promise<{ q?: string | string[] }>;
}

/** Admin check of retrieval by meaning: how close each passage is to a typed question. */
export default async function RetrievalPage({ params, searchParams }: Props) {
  const { role } = await params;
  if (role !== "admin") notFound();
  await requireWorkspace(role);
  const tr = tx(await requestLocale());
  const raw = (await searchParams).q;
  const question = (typeof raw === "string" ? raw : "").trim().slice(0, 300);
  const configured = semanticConfigured();
  const ranked = question === "" || !configured ? null : await rankPassages(question);
  const keyword = new Set(question === "" ? [] : searchKnowledge(question).map((h) => h.unit.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <SearchCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold tracking-tight">{tr("Passage matching")}</h1>
      </div>
      <p className="max-w-3xl text-sm text-muted-foreground">
        {tr(
          "Type a question as a farmer or a judge would. Each written passage gets a closeness score from 0 to 1. The assistant only uses passages at or above {floor}, and at most three. Try several questions that should and should not match, then decide whether the floor is right.",
          { floor: FLOOR.toFixed(2) },
        )}
      </p>
      <form method="get" className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={question}
          maxLength={300}
          className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
          aria-label={tr("Question")}
        />
        <Button type="submit" size="sm">
          {tr("Score")}
        </Button>
      </form>
      {!configured && (
        <p className="text-sm text-muted-foreground">
          {tr("Retrieval by meaning is off: no embedding model is set.")}
        </p>
      )}
      {configured && question !== "" && ranked === null && (
        <p className="text-sm text-muted-foreground">
          {tr("The embedding service did not answer. Try again in a minute.")}
        </p>
      )}
      {ranked !== null && (
        <Card className="gap-3 p-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Passage")}</TableHead>
                <TableHead className="text-right">{tr("Closeness")}</TableHead>
                <TableHead>{tr("Used by meaning")}</TableHead>
                <TableHead>{tr("Found by keywords")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ranked.map((h, i) => (
                <TableRow key={h.unit.id}>
                  <TableCell>
                    <span className="font-mono text-xs">{h.unit.id}</span> {h.unit.title}
                  </TableCell>
                  <TableCell className="text-right font-mono">{h.score.toFixed(3)}</TableCell>
                  <TableCell>{h.score >= FLOOR && i < 3 ? tr("Yes") : ""}</TableCell>
                  <TableCell>{keyword.has(h.unit.id) ? tr("Yes") : ""}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
