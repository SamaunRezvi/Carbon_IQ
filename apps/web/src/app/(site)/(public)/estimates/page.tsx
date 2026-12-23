import type { Metadata } from "next";
import Link from "next/link";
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
import {
  driversOf,
  percent,
  plotsOf,
  report,
  samplingPriority,
  signedPercent,
  whole,
} from "@/lib/estimates";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Estimates" };

export default async function EstimatesPage() {
  const tr = tx(await requestLocale());
  const { overall, level } = report;
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{tr("Estimates and Reliability")}</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "For every surveyed plot, the model gives an estimate and a lower bound. A credit would rest on the lower bound only. Both are computed with the plot's own site left out, so the figures show how the method behaves at a site it has never seen.",
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard label={tr("Plots modelled")} value={String(overall.plots)} icon={Calculator} />
        <StatsCard label={tr("Sites")} value={String(overall.sites)} icon={MapPin} />
        <StatsCard
          label={tr("Bound held (target {level})", { level: percent(level) })}
          value={percent(overall.coverage)}
          icon={ShieldCheck}
        />
        <StatsCard
          label={tr("Median share withheld")}
          value={percent(overall.medianHaircut)}
          icon={Percent}
        />
      </div>

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {tr("What is estimated:")} {tr(report.target)} {tr(report.model)}{" "}
          {tr(
            "Converting to carbon needs species equations that are not in this dataset, so no credit amount is shown.",
          )}
        </p>
      </div>

      <Card className="gap-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{tr("Reliability by Site")}</h2>
          <BasisBadge basis="Estimated" />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Site")}</TableHead>
              <TableHead className="text-right">{tr("Plots")}</TableHead>
              <TableHead className="min-w-48">
                {tr("Bound held (marker at {level})", { level: percent(level) })}
              </TableHead>
              <TableHead className="text-right">{tr("Median share withheld")}</TableHead>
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
                        aria-label={tr("{share} of plots at or above the bound", {
                          share: percent(s.coverage),
                        })}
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
          {tr(
            "The {level} target is met across all plots together, not at every site. A site marked in red is one where the bound was too high for more than {rest} of its plots, so the method over-credited there. Sites with few plots vary more by chance.",
            { level: percent(level), rest: percent(1 - level) },
          )}
        </p>
      </Card>

      <Card className="gap-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{tr("Where to measure next")}</h2>
          <BasisBadge basis="Estimated" />
        </div>
        <p className="text-sm text-muted-foreground">
          {tr(
            "Sites are ranked by how far the lower bound fell short of the target when the site was left out. The first rows are where new measured plots would help most. This is a rule on measured reliability, not a trained model, and it has not been shown to do better than picking sites at random.",
          )}
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Site")}</TableHead>
              <TableHead className="text-right">{tr("Plots")}</TableHead>
              <TableHead className="text-right">{tr("Bound held")}</TableHead>
              <TableHead className="text-right">{tr("Short of target")}</TableHead>
              <TableHead className="text-right">{tr("Median share withheld")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {samplingPriority().map((s) => (
              <TableRow key={s.site}>
                <TableCell>{s.site}</TableCell>
                <TableCell className="text-right">{s.plots}</TableCell>
                <TableCell className="text-right">{percent(s.coverage)}</TableCell>
                <TableCell className="text-right">
                  {s.shortfall > 0 ? percent(s.shortfall) : tr("None")}
                </TableCell>
                <TableCell className="text-right">{percent(s.medianHaircut)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-sm">
          <Link href="/unlock" className="text-primary underline">
            {tr("See how many plots would open these sites")}
          </Link>
        </p>
      </Card>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{tr("Plots by Site")}</h2>
          <BasisBadge basis="Estimated" />
        </div>
        <p className="text-sm text-muted-foreground">
          {tr(
            "The last three columns show what pushed each estimate up or down. For each one, the model that never saw the plot's site is asked again with that driver taken from every plot of the other sites in turn. The percentage is how far the real estimate sits above (+) or below (-) the average of those answers. Place stands for latitude and longitude together, so it mostly reflects the site's coast and soil, not something a planter can change. These are effects inside the model, not proof of cause in the forest.",
          )}
        </p>
        {report.sites.map((s) => (
          <Card key={s.site} className="p-0">
            <details className="group">
              <summary className="flex cursor-pointer items-center justify-between px-6 py-4 font-medium">
                <span>
                  {s.site}{" "}
                  <span className="text-muted-foreground">
                    ({tr("{count} plots", { count: s.plots })})
                  </span>
                </span>
                <span className="text-sm text-muted-foreground group-open:hidden">
                  {tr("Show")}
                </span>
                <span className="hidden text-sm text-muted-foreground group-open:inline">
                  {tr("Hide")}
                </span>
              </summary>
              <div className="px-6 pb-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tr("Plot")}</TableHead>
                      <TableHead className="text-right">{tr("Estimate")}</TableHead>
                      <TableHead className="text-right">{tr("Lower bound")}</TableHead>
                      <TableHead className="text-right">{tr("Withheld")}</TableHead>
                      <TableHead className="text-right">{tr("Stand age")}</TableHead>
                      <TableHead className="text-right">{tr("Tidal position")}</TableHead>
                      <TableHead className="text-right">{tr("Place")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {plotsOf(s.site).map((p) => {
                      const d = driversOf(p.id);
                      return (
                        <TableRow key={p.id}>
                          <TableCell className="font-mono">{p.id}</TableCell>
                          <TableCell className="text-right">{whole(p.point)}</TableCell>
                          <TableCell className="text-right">{whole(p.lower)}</TableCell>
                          <TableCell className="text-right">{percent(p.haircut)}</TableCell>
                          <TableCell className="text-right">
                            {d ? signedPercent(d.age) : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            {d ? signedPercent(d.position) : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            {d ? signedPercent(d.location) : "-"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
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
