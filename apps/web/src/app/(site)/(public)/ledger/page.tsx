import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, CircleCheck, FlaskConical, Stamp } from "lucide-react";
import { BasisBadge, StatsCard } from "@/components/site/bits";
import { Badge } from "@/components/ui/badge";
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
import { ledgerOverview } from "@carbon-iq/db";
import { whole } from "@/lib/estimates";
import { ruleChecks } from "@/lib/rule-check";
import { sandbox } from "@/lib/sandbox";
import { OUTCOME_TEXT, read } from "@/lib/server/db";

export const metadata: Metadata = { title: "Ledger" };
// The issued count is read from the main ledger on every request, so it is never stale.
export const dynamic = "force-dynamic";

const ISSUED = new Set(["issued", "authorized", "retired"]);

const short = (hash: string): string => `${hash.slice(0, 10)}...`;

interface Props {
  readonly searchParams: Promise<{ tamper?: string }>;
}

export default async function LedgerPage({ searchParams }: Props) {
  const { tamper } = await searchParams;
  const requested = tamper === undefined ? null : Number.parseInt(tamper, 10);
  const demo = sandbox(Number.isInteger(requested) ? requested : null);
  const { plot, checks } = ruleChecks();
  const { verification } = demo;
  const outcome = await read((db) => ledgerOverview(db, "main"));
  const issued = outcome.ok
    ? outcome.value.units.filter((u) => ISSUED.has(u.state)).reduce((n, u) => n + u.count, 0)
    : null;
  const granted = outcome.ok
    ? (outcome.value.consent.find((c) => c.status === "granted")?.count ?? 0)
    : null;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Ledger and Credit Rules</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Every credit unit would be written to an append-only ledger. Each entry carries the hash
          of the one before it, so changing any past entry breaks every entry after it and anyone
          can detect that by recomputing the hashes.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Real Credit Units</h2>
        <div className="grid max-w-xs grid-cols-1 gap-4">
          <StatsCard
            label="Units issued"
            value={issued === null ? "Not read" : issued.toLocaleString("en")}
            icon={Stamp}
          />
        </div>
        <p className="max-w-3xl text-muted-foreground">
          {!outcome.ok
            ? `${OUTCOME_TEXT[outcome.reason]} The current estimates are a tree-size index, not tonnes of CO2e, so the rules below refuse any unit made from them.`
            : (issued ?? 0) > 0
              ? "Counted from the main ledger. Every issued unit passed the rules below."
              : granted === 0
                ? "Counted from the main ledger. No unit has been issued, and none can be yet, for two reasons. No consent from a plot owner is on record, and the current estimates are a tree-size index, not tonnes of CO2e. The rules below refuse both cases."
                : "Counted from the main ledger. No unit has been issued, and none can be yet: the current estimates are a tree-size index, not tonnes of CO2e. The rules below refuse such a unit, and one with no consent on record."}{" "}
          They are run now and nothing is stored. The first, second and last rows use the real
          estimate for plot {plot.id} ({plot.site}). The consent row is a simulation, because no
          real unit in tonnes of CO2e exists to test it on.
        </p>
        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Action</TableHead>
                <TableHead>Result</TableHead>
                <TableHead>Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {checks.map((c) => (
                <TableRow key={c.title}>
                  <TableCell className="font-medium whitespace-normal">{c.title}</TableCell>
                  <TableCell>
                    {c.outcome === "accepted" ? (
                      <Badge className="border-emerald-200 bg-emerald-100 text-emerald-700">
                        Accepted
                      </Badge>
                    ) : (
                      <Badge variant="destructive">Refused</Badge>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">{c.detail}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <p className="text-sm text-muted-foreground">
          Estimate for {plot.id}: {whole(plot.point)}, lower bound {whole(plot.lower)} (index
          units).
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">Try the Ledger</h2>
          <BasisBadge basis="Simulated" />
        </div>
        <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Simulation. The units, plots and quantities below are invented to show how the ledger
            works. They are not real credits and are not used in any calculation.
          </p>
        </div>

        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">Entry</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Previous hash</TableHead>
                <TableHead>Hash</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {demo.entries.map((e) => {
                const payload = e.payload as { type: string; unitId: string };
                const broken = !verification.valid && verification.index === e.index;
                return (
                  <TableRow key={e.index} className={broken ? "bg-destructive/10" : undefined}>
                    <TableCell className="text-right">{e.index}</TableCell>
                    <TableCell>{payload.type}</TableCell>
                    <TableCell>{payload.unitId}</TableCell>
                    <TableCell className="font-mono text-xs">{short(e.prevHash)}</TableCell>
                    <TableCell className="font-mono text-xs">{short(e.hash)}</TableCell>
                    <TableCell>
                      {demo.tampered === e.index ? (
                        <Badge variant="destructive">edited</Badge>
                      ) : (
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/ledger?tamper=${String(e.index)}`}>Edit this entry</Link>
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>

        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg p-4 text-sm ${
            verification.valid
              ? "bg-emerald-100 text-emerald-800"
              : "bg-destructive/10 text-destructive"
          }`}
        >
          {verification.valid ? (
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <p>
            {verification.valid
              ? "Verification passed: every hash matches and every entry links to the one before."
              : `Verification failed at entry ${String(verification.index)} (${verification.reason} mismatch). Entries from there on cannot be trusted.`}
          </p>
        </div>
        {demo.tampered !== null && (
          <Button variant="outline" asChild>
            <Link href="/ledger">Undo the edit</Link>
          </Button>
        )}
        <p className="text-sm text-muted-foreground">
          Merkle root of the entry hashes: <span className="font-mono break-all">{demo.root}</span>.
          Publishing this one value lets anyone later prove that a given entry was part of the
          ledger.
        </p>
      </section>
    </div>
  );
}
