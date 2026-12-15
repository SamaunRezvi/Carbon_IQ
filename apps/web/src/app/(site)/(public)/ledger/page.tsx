import type { Metadata } from "next";
import { requireSignIn } from "@/lib/server/identity";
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
import { tx, type Tr } from "@/lib/messages/workspace";
import { OUTCOME_TEXT, read } from "@/lib/server/db";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Ledger" };
// The issued count is read from the main ledger on every request, so it is never stale.
export const dynamic = "force-dynamic";

const ISSUED = new Set(["issued", "authorized", "retired"]);

const short = (hash: string): string => `${hash.slice(0, 10)}...`;

/** The rule messages carry numbers, so the ones that do are matched and filled in. */
function checkDetail(tr: Tr, detail: string): string {
  const quantity = /^Quantity is the lower bound \((.+)\), not the estimate \((.+)\)\.$/.exec(
    detail,
  );
  if (quantity !== null) {
    return tr("Quantity is the lower bound ({lower}), not the estimate ({point}).", {
      lower: quantity[1] ?? "",
      point: quantity[2] ?? "",
    });
  }
  const level = /^Level (.+) is below (.+)\.$/.exec(detail);
  if (level !== null) {
    return tr("Level {level} is below {minimum}.", {
      level: level[1] ?? "",
      minimum: level[2] ?? "",
    });
  }
  return tr(detail);
}

interface Props {
  readonly searchParams: Promise<{ tamper?: string }>;
}

export default async function LedgerPage({ searchParams }: Props) {
  await requireSignIn("/ledger");
  const tr = tx(await requestLocale());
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
        <h1 className="text-3xl font-bold tracking-tight">{tr("Ledger and Credit Rules")}</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "Every credit unit would be written to an append-only ledger. Each entry carries the hash of the one before it, so changing any past entry breaks every entry after it and anyone can detect that by recomputing the hashes.",
          )}
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{tr("Real Credit Units")}</h2>
        <div className="grid max-w-xs grid-cols-1 gap-4">
          <StatsCard
            label={tr("Units issued")}
            value={issued === null ? tr("Not read") : issued.toLocaleString("en")}
            icon={Stamp}
          />
        </div>
        <p className="max-w-3xl text-muted-foreground">
          {!outcome.ok
            ? `${tr(OUTCOME_TEXT[outcome.reason])} ${tr("The current estimates are a tree-size index, not tonnes of CO2e, so the rules below refuse any unit made from them.")}`
            : (issued ?? 0) > 0
              ? tr("Counted from the main ledger. Every issued unit passed the rules below.")
              : granted === 0
                ? tr(
                    "Counted from the main ledger. No unit has been issued, and none can be yet, for two reasons. No consent from a plot owner is on record, and the current estimates are a tree-size index, not tonnes of CO2e. The rules below refuse both cases.",
                  )
                : tr(
                    "Counted from the main ledger. No unit has been issued, and none can be yet: the current estimates are a tree-size index, not tonnes of CO2e. The rules below refuse such a unit, and one with no consent on record.",
                  )}{" "}
          {tr(
            "They are run now and nothing is stored. The first, second and last rows use the real estimate for plot {id} ({site}). The consent row is a simulation, because no real unit in tonnes of CO2e exists to test it on.",
            { id: plot.id, site: plot.site },
          )}
        </p>
        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Action")}</TableHead>
                <TableHead>{tr("Result")}</TableHead>
                <TableHead>{tr("Reason")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {checks.map((c) => (
                <TableRow key={c.title}>
                  <TableCell className="font-medium whitespace-normal">{tr(c.title)}</TableCell>
                  <TableCell>
                    {c.outcome === "accepted" ? (
                      <Badge className="border-emerald-200 bg-emerald-100 text-emerald-700">
                        {tr("Accepted")}
                      </Badge>
                    ) : (
                      <Badge variant="destructive">{tr("Refused")}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">{checkDetail(tr, c.detail)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <p className="text-sm text-muted-foreground">
          {tr("Estimate for {id}: {point}, lower bound {lower} (index units).", {
            id: plot.id,
            point: whole(plot.point),
            lower: whole(plot.lower),
          })}
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{tr("Try the Ledger")}</h2>
          <BasisBadge basis="Simulated" />
        </div>
        <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {tr(
              "Simulation. The units, plots and quantities below are invented to show how the ledger works. They are not real credits and are not used in any calculation.",
            )}
          </p>
        </div>

        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">{tr("Entry")}</TableHead>
                <TableHead>{tr("Event")}</TableHead>
                <TableHead>{tr("Unit")}</TableHead>
                <TableHead>{tr("Previous hash")}</TableHead>
                <TableHead>{tr("Hash")}</TableHead>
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
                        <Badge variant="destructive">{tr("edited")}</Badge>
                      ) : (
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/ledger?tamper=${String(e.index)}`}>
                            {tr("Edit this entry")}
                          </Link>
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
              ? tr(
                  "Verification passed: every hash matches and every entry links to the one before.",
                )
              : tr(
                  "Verification failed at entry {index} ({reason} mismatch). Entries from there on cannot be trusted.",
                  { index: String(verification.index), reason: verification.reason },
                )}
          </p>
        </div>
        {demo.tampered !== null && (
          <Button variant="outline" asChild>
            <Link href="/ledger">{tr("Undo the edit")}</Link>
          </Button>
        )}
        <p className="text-sm text-muted-foreground">
          {tr("Merkle root of the entry hashes:")}{" "}
          <span className="font-mono break-all">{demo.root}</span>.{" "}
          {tr(
            "Publishing this one value lets anyone later prove that a given entry was part of the ledger.",
          )}
        </p>
      </section>
    </div>
  );
}
