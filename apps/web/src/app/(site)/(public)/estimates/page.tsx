import type { Metadata } from "next";
import { Calculator, Info, MapPin, Percent, ShieldCheck } from "lucide-react";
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
import { percent, plotsOf, report, whole } from "@/lib/estimates";

export const metadata: Metadata = { title: "Estimates" };

export default function EstimatesPage() {
  const { overall, level } = report;
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Estimates and Reliability</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          For every surveyed plot, the model gives an estimate and a lower bound. A credit would
          rest on the lower bound only. Both are computed with the plot&apos;s own site left out, so
          the figures show how the method behaves at a site it has never seen.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard label="Plots modelled" value={String(overall.plots)} icon={Calculator} />
        <StatsCard label="Sites" value={String(overall.sites)} icon={MapPin} />
        <StatsCard
          label={`Bound held (target ${percent(level)})`}
          value={percent(overall.coverage)}
          icon={ShieldCheck}
        />
        <StatsCard
          label="Median share withheld"
          value={percent(overall.medianHaircut)}
          icon={Percent}
        />
      </div>

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          What is estimated: {report.target} {report.model} Converting to carbon needs species
          equations that are not in this dataset, so no credit amount is shown.
        </p>
      </div>

      <Card className="gap-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">Reliability by Site</h2>
          <BasisBadge basis="Estimated" />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Site</TableHead>
              <TableHead className="text-right">Plots</TableHead>
              <TableHead className="min-w-48">Bound held (marker at {percent(level)})</TableHead>
              <TableHead className="text-right">Median share withheld</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.sites.map((s) => {
              const short = s.coverage < level;
              return (
                <TableRow key={s.site}>
                  <TableCell className="font-medium">{s.site}</TableCell>
                  <TableCell className="text-right">{s.plots}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div
                        className="relative h-2.5 w-40 rounded-full bg-muted"
                        role="img"
                        aria-label={`${percent(s.coverage)} of plots at or above the bound`}
                      >
                        <span
                          className={`absolute inset-y-0 left-0 rounded-full ${
                            short ? "bg-destructive" : "bg-primary"
                          }`}
                          style={{ width: `${String(s.coverage * 100)}%` }}
                        />
                        <i
                          className="absolute -top-1 -bottom-1 w-0.5 bg-accent"
                          style={{ left: `${String(level * 100)}%` }}
                        />
                      </div>
                      <span className={short ? "font-semibold text-destructive" : ""}>
                        {percent(s.coverage)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{percent(s.medianHaircut)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <p className="text-sm text-muted-foreground">
          The {percent(level)} target is met across all plots together, not at every site. A site
          marked in red is one where the bound was too high for more than {percent(1 - level)} of
          its plots, so the method over-credited there. Sites with few plots vary more by chance.
        </p>
      </Card>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Plots by Site</h2>
        {report.sites.map((s) => (
          <Card key={s.site} className="p-0">
            <details className="group">
              <summary className="flex cursor-pointer items-center justify-between px-6 py-4 font-medium">
                <span>
                  {s.site} <span className="text-muted-foreground">({s.plots} plots)</span>
                </span>
                <span className="text-sm text-muted-foreground group-open:hidden">Show</span>
                <span className="hidden text-sm text-muted-foreground group-open:inline">Hide</span>
              </summary>
              <div className="px-6 pb-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Plot</TableHead>
                      <TableHead className="text-right">Estimate</TableHead>
                      <TableHead className="text-right">Lower bound</TableHead>
                      <TableHead className="text-right">Withheld</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {plotsOf(s.site).map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono">{p.id}</TableCell>
                        <TableCell className="text-right">{whole(p.point)}</TableCell>
                        <TableCell className="text-right">{whole(p.lower)}</TableCell>
                        <TableCell className="text-right">{percent(p.haircut)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </details>
          </Card>
        ))}
      </section>
    </div>
  );
}
