import { listFieldChecks } from "@carbon-iq/db";
import { notFound } from "next/navigation";
import { ListChecks } from "lucide-react";
import { BasisBadge, StatsCard } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { whole } from "@/lib/estimates";
import { tx } from "@/lib/messages/workspace";
import { regrowthCheck, type RegrowthStatus } from "@/lib/regrowth";
import { REASONS, reviewQueue } from "@/lib/review-queue";
import { read } from "@/lib/server/db";
import { requireWorkspace } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import { LAYERS } from "@/lib/simulator-charts";
import { isRole } from "@/lib/site-roles";

export const dynamic = "force-dynamic";

const STATUS: Readonly<Record<RegrowthStatus, string>> = {
  loss: "Lower than the first survey: possible cutting or loss",
  below: "Grew less than the cautious expectation",
  ok: "As expected or better",
  "no-curve": "No growth curve for this plot",
};

interface Props {
  readonly params: Promise<{ role: string }>;
}

export default async function ReviewPage({ params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  await requireWorkspace(role);
  const tr = tx(await requestLocale());
  const { total, entries } = reviewQueue();
  const label = (layer: string) => LAYERS.find((l) => l.layer === layer)?.label ?? layer;
  const checks = await read((db) => listFieldChecks(db));
  const again = (checks.ok ? checks.value : []).flatMap((c) => {
    const r = regrowthCheck(c.plotCode, c.value, c.measuredOn);
    return r === null ? [] : [{ ...r, id: c.id, ledger: c.ledger, measuredOn: c.measuredOn }];
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{tr("Records to review")}</h1>
        <BasisBadge basis="Estimated" />
      </div>
      <p className="max-w-3xl text-sm text-muted-foreground">
        {tr(
          "Every registered plot record is checked against all the others by the same layers as the fraud simulator, including the learned detector. A flag asks a person to look, it does not say the record is wrong, and nearby subplots can look alike for honest reasons.",
        )}
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatsCard label={tr("Records checked")} value={String(total)} icon={ListChecks} />
        <StatsCard
          label={tr("Flagged for a look")}
          value={String(entries.length)}
          icon={ListChecks}
        />
      </div>
      <Card className="p-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Plot")}</TableHead>
              <TableHead>{tr("Site")}</TableHead>
              <TableHead>{tr("Surveyed")}</TableHead>
              <TableHead className="text-right">{tr("Measured")}</TableHead>
              <TableHead className="text-right">{tr("Estimate")}</TableHead>
              <TableHead>{tr("Why it was flagged")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="font-mono">{e.id}</TableCell>
                <TableCell>{e.site}</TableCell>
                <TableCell>{e.surveyedAt}</TableCell>
                <TableCell className="text-right">{whole(e.observed)}</TableCell>
                <TableCell className="text-right">{whole(e.point)}</TableCell>
                <TableCell>
                  <ul className="space-y-1">
                    {e.layers.map((l) => (
                      <li key={l}>
                        <span className="font-medium">{tr(label(l))}:</span> {tr(REASONS[l])}
                      </li>
                    ))}
                  </ul>
                </TableCell>
              </TableRow>
            ))}
            {entries.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  {tr("No record is flagged.")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
      <Card className="gap-3 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">{tr("Plots measured again")}</h2>
          <BasisBadge basis="Indicative" />
        </div>
        <p className="text-sm text-muted-foreground">
          {tr(
            "An auditor's new measurement is compared with the plot's first survey. Lower than the survey means trees may have been cut or lost. The expectation scales the survey along the published regional growth curve, which was fitted on biomass carbon, and the cautious value takes off the site's withheld share.",
          )}
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Plot")}</TableHead>
              <TableHead>{tr("Measured again")}</TableHead>
              <TableHead className="text-right">{tr("First survey")}</TableHead>
              <TableHead className="text-right">{tr("Cautious expectation")}</TableHead>
              <TableHead className="text-right">{tr("New measurement")}</TableHead>
              <TableHead>{tr("Result")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {again.map((g) => (
              <TableRow key={g.id}>
                <TableCell className="font-mono">
                  {g.plotCode}
                  {g.ledger === "sandbox" ? ` (${tr("practice")})` : ""}
                </TableCell>
                <TableCell>{g.measuredOn}</TableCell>
                <TableCell className="text-right">{whole(g.surveyed)}</TableCell>
                <TableCell className="text-right">
                  {g.cautious === null ? "" : whole(g.cautious)}
                </TableCell>
                <TableCell className="text-right">{whole(g.measured)}</TableCell>
                <TableCell className={g.status === "ok" ? "" : "font-medium text-destructive"}>
                  {tr(STATUS[g.status])}
                </TableCell>
              </TableRow>
            ))}
            {again.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  {checks.ok
                    ? tr("No plot has been measured again yet.")
                    : tr("The database is not connected, so measurements cannot be read.")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <p className="text-xs text-muted-foreground">{tr("Stand index, cm2 m.")}</p>
      </Card>
    </div>
  );
}
