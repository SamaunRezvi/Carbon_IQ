"use client";

import Link from "next/link";
import { Calculator, MapPin, Percent, ShieldCheck, Stamp } from "lucide-react";
import { StatsCard } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMemo, useState } from "react";
import {
  boxBySite,
  byAge,
  composition,
  heat,
  predictedVsObserved,
  profiles,
  ranges,
  reliability,
  residuals,
  siteProfile,
  waterfall,
} from "../lib/charts";
import { dashPlots, dataQuality, headline } from "../lib/dashboard-data";
import { percent, report } from "../lib/estimates";
import { plots } from "../lib/plots";
import { Chart } from "./Chart";

const MODEL_SOURCE = "estimates.json, from the model service run on the Figshare tree surveys";
const FIELD_SOURCE = "plots.json, from the Figshare tree surveys (Uddin and Lovelock, 2023)";

export function Dashboard() {
  const [site, setSite] = useState<string | null>(null);
  const visible = useMemo(
    () => (site === null ? dashPlots : dashPlots.filter((p) => p.site === site)),
    [site],
  );
  const figures = headline(site);
  const quality = dataQuality();

  const reliabilityChart = useMemo(() => reliability(site), [site]);
  const rangeChart = useMemo(() => ranges(site), [site]);
  const calibration = useMemo(() => predictedVsObserved(visible), [visible]);
  const error = useMemo(() => residuals(visible), [visible]);
  const age = useMemo(() => byAge(visible), [visible]);
  const heatmap = useMemo(() => heat(visible), [visible]);
  const box = useMemo(() => boxBySite(visible), [visible]);
  const spider = useMemo(() => siteProfile(site), [site]);
  const tiles = useMemo(() => composition(visible), [visible]);
  const lines = useMemo(() => profiles(visible), [visible]);
  const flow = useMemo(() => waterfall(visible), [visible]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          An overview of the surveyed plots, the estimates and the ledger. Every figure is computed
          from the stored records shown under each chart.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          Site
          <select
            className="h-8 rounded-lg border bg-background px-2 text-sm"
            value={site ?? ""}
            onChange={(event) => {
              setSite(event.target.value === "" ? null : event.target.value);
            }}
          >
            <option value="">All sites</option>
            {report.sites.map((s) => (
              <option key={s.site} value={s.site}>
                {s.site}
              </option>
            ))}
          </select>
        </label>
        <span className="text-sm text-muted-foreground">
          The filter applies to every chart on this page.
        </span>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Headline Figures</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatsCard label="Plots modelled" value={String(figures.plots)} icon={Calculator} />
          <StatsCard label="Sites" value={String(figures.sites)} icon={MapPin} />
          <StatsCard
            label={`Bound held (target ${percent(report.level)})`}
            value={percent(figures.coverage)}
            icon={ShieldCheck}
          />
          <StatsCard
            label="Median share withheld"
            value={percent(figures.medianHaircut)}
            icon={Percent}
          />
          <StatsCard label="Credit units issued" value="0" icon={Stamp} />
        </div>
      </section>

      <h2 className="text-xl font-semibold">Reliability</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title="Reliability by site"
          description="Share of plots at or above the bound, against the target (red: below it), and the share withheld."
          source={MODEL_SOURCE}
          option={reliabilityChart.option}
          table={reliabilityChart.table}
          filename="reliability-by-site"
        />
        <Chart
          title="Estimate and lower bound by site"
          description="Each bar spans the median lower bound to the median estimate. A credit uses the bottom."
          source={MODEL_SOURCE}
          option={rangeChart.option}
          table={rangeChart.table}
          filename="estimate-and-lower-bound"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title="From estimate to creditable amount"
          description="The bound withholds part of the estimate. Only the dark bar could back a credit. Totals are over the plots shown."
          source={MODEL_SOURCE}
          option={flow.option}
          table={flow.table}
          filename="estimate-to-creditable"
        />
        <Chart
          title="Site profile"
          description="Five measures per site on a 0 to 100 scale. A larger, rounder shape is a stronger evidence base."
          source={MODEL_SOURCE}
          option={spider.option}
          table={spider.table}
          filename="site-profile"
          height={360}
        />
      </div>

      <h2 className="text-xl font-semibold">Calibration</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title="Predicted against measured"
          description="Each point is one plot, predicted by a model that never saw its site. The dashed line is a perfect match."
          source={MODEL_SOURCE}
          option={calibration.option}
          table={calibration.table}
          filename="predicted-vs-measured"
        />
        <Chart
          title="Prediction error"
          description="How many plots were predicted too low or too high, on the log scale."
          source={MODEL_SOURCE}
          option={error.option}
          table={error.table}
          filename="prediction-error"
        />
      </div>

      <h2 className="text-xl font-semibold">Field data</h2>
      <p className="text-sm text-muted-foreground">
        The structure index describes tree size (sum of diameter squared times height). It is not a
        carbon amount.
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title="Structure index by stand age"
          description="One point per plot, split by tidal position."
          source={FIELD_SOURCE}
          option={age.option}
          table={age.table}
          filename="structure-by-age"
        />
        <Chart
          title="Median index by site and position"
          description="Darker cells hold larger trees. Empty cells have no plots."
          source={FIELD_SOURCE}
          option={heatmap.option}
          table={heatmap.table}
          filename="index-by-site-and-position"
        />
        <Chart
          title="Spread of the index within each site"
          description="Box: middle half of plots. Line inside: median. Dots: unusual plots."
          source={FIELD_SOURCE}
          option={box.option}
          table={box.table}
          filename="index-spread-by-site"
        />
      </div>

      <h2 className="text-xl font-semibold">Evidence base</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title="Plots by site and position"
          description="Each block is a group of surveyed plots, with the plot count. Land is landward, Mid is middle, Sea is seaside. Larger blocks mean more evidence."
          source={FIELD_SOURCE}
          option={tiles.option}
          table={tiles.table}
          filename="plots-by-site-and-position"
        />
        <Chart
          title="Plot profiles"
          description="Each line is one plot, followed across age, measured value, prediction, lower bound and share withheld. Drag along an axis to select."
          source={MODEL_SOURCE}
          option={lines.option}
          table={lines.table}
          filename="plot-profiles"
          height={360}
        />
      </div>

      <h2 className="text-xl font-semibold">Ledger and Consent</h2>
      <Card className="p-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Credit unit state</TableHead>
              <TableHead className="text-right">Units</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {["Proposed", "Issued", "Retired", "Rejected"].map((state) => (
              <TableRow key={state}>
                <TableCell className="font-medium">{state}</TableCell>
                <TableCell className="text-right">0</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <p className="text-sm text-muted-foreground">
        No ledger entries and no consent records exist yet, so there is nothing to chart here. See{" "}
        <Link href="/ledger" className="text-primary underline">
          the ledger page
        </Link>{" "}
        for the rules and a simulation.
      </p>

      <h2 className="text-xl font-semibold">Data Sources</h2>
      <Card className="p-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Records</TableHead>
              <TableHead className="text-right">Subplots</TableHead>
              <TableHead className="text-right">Missing age</TableHead>
              <TableHead className="text-right">Missing position</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {quality.map((q) => (
              <TableRow key={q.label}>
                <TableCell className="font-medium">{q.label}</TableCell>
                <TableCell className="text-right">{q.subplots}</TableCell>
                <TableCell className="text-right">{q.missingAge}</TableCell>
                <TableCell className="text-right">{q.missingPosition}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <p className="text-sm text-muted-foreground">
        {plots.source.title}. {plots.source.attribution} Licence {plots.source.licence}. Retrieved{" "}
        {plots.source.retrievedAt}.{" "}
        <a href={plots.source.url} className="text-primary underline">
          Dataset page
        </a>
        . {plots.source.excluded} subplots were set aside because their recorded position disagrees
        with the rest of their transect. Plots without an age (the reference site) are not modelled.
      </p>
    </div>
  );
}
