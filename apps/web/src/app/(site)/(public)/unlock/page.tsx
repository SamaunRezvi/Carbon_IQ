import type { Metadata } from "next";
import Link from "next/link";
import { Info, LockOpen, Ruler, Sprout } from "lucide-react";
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
import { percent, report, whole } from "@/lib/estimates";
import { DRAWS } from "@/lib/measurement-value";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";
import { unlockPlans } from "@/lib/unlock";

export const metadata: Metadata = { title: "Field plan to open held-back sites" };

export default async function UnlockPage() {
  const tr = tx(await requestLocale());
  const plans = unlockPlans();
  const opened = plans.filter((p) => p.measure !== null);
  const toMeasure = opened.reduce((a, p) => a + (p.measure ?? 0), 0);
  const opens = opened.reduce((a, p) => a + p.opens, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">
            {tr("Field plan to open held-back sites")}
          </h1>
          <BasisBadge basis="Estimated" />
        </div>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "At {count} of {sites} sites the model's lower bound held for fewer than {level} of plots, so their plots cannot be offered and their landowners cannot sell. This page works out how many plots an auditor would have to measure at each of them before it can open, which plots, and what each hectare would then carry.",
            { count: plans.length, sites: report.sites.length, level: percent(report.level) },
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard label={tr("Sites held back")} value={String(plans.length)} icon={LockOpen} />
        <StatsCard label={tr("Plots to measure")} value={String(toMeasure)} icon={Ruler} />
        <StatsCard label={tr("Plots that would open")} value={String(opens)} icon={Sprout} />
      </div>

      <Card className="gap-4 p-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Site")}</TableHead>
              <TableHead className="text-right">{tr("Bound held now")}</TableHead>
              <TableHead className="text-right">{tr("Plots to measure")}</TableHead>
              <TableHead className="text-right">{tr("Bound held after")}</TableHead>
              <TableHead className="text-right">{tr("Withheld now, after")}</TableHead>
              <TableHead className="text-right">{tr("Plots that open")}</TableHead>
              <TableHead className="text-right">{tr("Credit per hectare after (tCO2e)")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.map((p) => (
              <TableRow key={p.site}>
                <TableCell className="font-medium">{p.site}</TableCell>
                <TableCell className="text-right">{percent(p.coverageNow)}</TableCell>
                {p.measure === null ? (
                  <TableCell colSpan={5} className="text-muted-foreground">
                    {tr(
                      "Not reached with the {plots} plots surveyed here. New plots have to be surveyed at this site first.",
                      { plots: p.plots },
                    )}
                  </TableCell>
                ) : (
                  <>
                    <TableCell className="text-right font-semibold">{p.measure}</TableCell>
                    <TableCell className="text-right">{percent(p.coverageAfter ?? 0)}</TableCell>
                    <TableCell className="text-right">
                      {percent(p.withheldNow)}, {percent(p.withheldAfter ?? 0)}
                    </TableCell>
                    <TableCell className="text-right">{p.opens}</TableCell>
                    <TableCell className="text-right">
                      {p.creditPerHectare === null ? "" : whole(p.creditPerHectare)}
                    </TableCell>
                  </>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {opened.length > 0 && (
        <Card className="gap-3 p-6">
          <h2 className="text-xl font-semibold">{tr("Which plots to measure")}</h2>
          <p className="text-sm text-muted-foreground">
            {tr(
              "One stratified random choice across tidal positions, the way the auditor's sample is drawn. Choosing plots by the model's uncertainty did not do better than random in our tests, so it is not used.",
            )}
          </p>
          <ul className="space-y-2 text-sm">
            {opened.map((p) => (
              <li key={p.site}>
                <span className="font-medium">{p.site}:</span>{" "}
                <span className="font-mono">{p.which.join(", ")}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-2">
          <p>
            {tr(
              "How it is worked out: for each number of plots, that many are drawn {draws} times, the site's bound is recalibrated from them with the same rule the auditor's recalibration uses, and it is checked on the site's plots that were not drawn. A site counts as open at the first number where the bound holds for the target share, and still does one plot later, so a lucky draw does not open it. The measured values are the published survey itself.",
              { draws: DRAWS },
            )}
          </p>
          <p>
            {tr(
              "The price of opening: once a site's bound is fitted on its own plots it is honest for that site, and at the hardest sites it withholds more of each estimate than today. A smaller credit that can be trusted replaces no credit at all.",
            )}
          </p>
          <p>
            {tr(
              "Credit per hectare is the mean of the site's plots from their measured stems, counted at the new bound. It is Indicative: a unit is still issued only after the field check, approval and the registry.",
            )}{" "}
            <Link href="/estimates" className="text-primary underline">
              {tr("Estimates and reliability")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
