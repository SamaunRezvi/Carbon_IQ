"use client";

import Link from "next/link";
import type { LedgerOverview } from "@carbon-iq/db";
import {
  BellRing,
  Calculator,
  CalendarClock,
  Link2,
  MapPin,
  Percent,
  RadioTower,
  Scale,
  ShieldCheck,
  Stamp,
} from "lucide-react";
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
import {
  assistantScores,
  benefitShares,
  consentByStatus,
  entriesOverTime,
  unitsByState,
} from "../lib/ledger-charts";
import { percent, report } from "../lib/estimates";
import { plots } from "../lib/plots";
import { Chart } from "./Chart";

const MODEL_SOURCE = "estimates.json, from the model service run on the Figshare tree surveys";
const FIELD_SOURCE = "plots.json, from the Figshare tree surveys (Uddin and Lovelock, 2023)";
const ISSUED_STATES = new Set(["issued", "authorized", "retired"]);

/** The main ledger as read on the server, or why it could not be read. */
export type LedgerPanel =
  | { readonly ok: true; readonly overview: LedgerOverview }
  | { readonly ok: false; readonly message: string };

function stamp(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

/** Summaries of the attack simulator and the assistant evaluation, computed on the server. */
export interface PlatformChecks {
  readonly seed: number;
  readonly attacks: {
    readonly injected: number;
    readonly rejected: number;
    readonly review: number;
    readonly missed: number;
    readonly controlRecords: number;
    readonly falseAlarms: number;
  };
  readonly assistant: {
    readonly asked: number;
    readonly correct: number;
    readonly byCategory: readonly {
      readonly category: string;
      readonly asked: number;
      readonly correct: number;
    }[];
  };
}

export function Dashboard({
  ledger,
  checks,
}: {
  readonly ledger: LedgerPanel;
  readonly checks: PlatformChecks;
}) {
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
  const overview = ledger.ok ? ledger.overview : null;
  const issuedUnits =
    overview === null
      ? null
      : overview.units.filter((u) => ISSUED_STATES.has(u.state)).reduce((n, u) => n + u.count, 0);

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
          <StatsCard
            label="Credit units issued"
            value={issuedUnits === null ? "Not available" : issuedUnits.toLocaleString("en")}
            icon={Stamp}
          />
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
      {overview === null ? (
        <Card className="p-6 text-sm text-muted-foreground">
          {ledger.ok ? null : ledger.message} The charts above come from the published survey and do
          not need the database.
        </Card>
      ) : (
        <LedgerSection overview={overview} />
      )}

      <ChecksSection checks={checks} />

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

function LedgerSection({ overview }: { readonly overview: LedgerOverview }) {
  const source = `Main ledger in the platform database, read ${stamp(overview.updatedAt)}`;
  const units = unitsByState(overview);
  const entries = entriesOverTime(overview);
  const consent = consentByStatus(overview);
  const shares = benefitShares(overview);
  const total = overview.units.reduce((n, u) => n + u.count, 0);
  const verification = overview.check.verification;
  const chain = !verification.valid
    ? `Broken at entry ${String(verification.index)}`
    : overview.check.batchesValid
      ? "Intact"
      : "Batch root mismatch";
  const granted = overview.consent.find((c) => c.status === "granted")?.count ?? 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          label="Units on the main ledger"
          value={total.toLocaleString("en")}
          icon={Stamp}
        />
        <StatsCard
          label="Issued at the lower bound (tCO2e)"
          value={overview.issuedQuantity.toLocaleString("en", { maximumFractionDigits: 1 })}
          icon={Scale}
        />
        <StatsCard
          label={`Chain check, ${overview.check.entries.toLocaleString("en")} entries`}
          value={chain}
          icon={Link2}
        />
        <StatsCard
          label="Last site recalibration"
          value={
            overview.lastRecalibration === null
              ? "None yet"
              : overview.lastRecalibration.slice(0, 10)
          }
          icon={CalendarClock}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title="Credit units by state"
          description={
            total === 0
              ? "No unit has been proposed on the main ledger yet. Every state is listed so the scale stays the same as units arrive."
              : "Each unit moves left to right: proposed, validated, verified, issued, authorised, retired. Red: rejected."
          }
          source={source}
          option={units.option}
          table={units.table}
          filename="units-by-state"
        />
        <Chart
          title="Ledger entries over time"
          description={
            overview.entriesByDay.length === 0
              ? "No entries are on the main ledger yet. The chart fills as units are proposed and move through review."
              : "Bars: entries written that day. Line: running total. Each entry is hash-linked to the one before."
          }
          source={source}
          option={entries.option}
          table={entries.table}
          filename="ledger-entries-over-time"
          empty="No entries yet."
        />
        <Chart
          title="Consent records by status"
          description={`${String(overview.projects)} project${overview.projects === 1 ? "" : "s"} registered. A unit can only be issued against granted consent.`}
          source={source}
          option={consent.option}
          table={consent.table}
          filename="consent-by-status"
        />
        <Chart
          title="Benefit share for landholders"
          description={
            granted === 0
              ? "No consent has been granted yet, so there are no benefit shares to show."
              : "Share of credit value agreed for the landholder, one count per granted consent."
          }
          source={source}
          option={shares.option}
          table={shares.table}
          filename="benefit-shares"
          empty="No granted consent yet."
        />
      </div>

      <h3 className="text-lg font-semibold">Field stations</h3>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          label="Stations reporting"
          value={overview.stations.devices.toLocaleString("en")}
          icon={RadioTower}
        />
        <StatsCard
          label="Messages in the last 24 hours"
          value={overview.stations.messagesLastDay.toLocaleString("en")}
          icon={CalendarClock}
        />
        <StatsCard
          label="Open alerts (critical)"
          value={`${String(overview.stations.openAlerts)} (${String(overview.stations.openCritical)})`}
          icon={BellRing}
        />
        <StatsCard
          label="Field checks recorded"
          value={overview.fieldChecks.toLocaleString("en")}
          icon={ShieldCheck}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {source}.{" "}
        {overview.stations.lastMessage === null
          ? "No station message has arrived yet."
          : `Last station message ${stamp(overview.stations.lastMessage)}.`}{" "}
        Anyone can check the chain on their own with the{" "}
        <a href="/api/export/registry" className="text-primary underline">
          registry export
        </a>
        . The{" "}
        <Link href="/ledger" className="text-primary underline">
          ledger page
        </Link>{" "}
        explains the rules.
      </p>
    </div>
  );
}

const share = (part: number, whole: number): string =>
  whole === 0 ? "none" : `${((part / whole) * 100).toFixed(1)}%`;

function ChecksSection({ checks }: { readonly checks: PlatformChecks }) {
  const { attacks, assistant } = checks;
  const scores = useMemo(() => assistantScores(assistant.byCategory), [assistant.byCategory]);
  return (
    <>
      <h2 className="text-xl font-semibold">Checks on the platform</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-4 self-start p-5">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-base">Attack simulation</strong>
            <BasisBadge basis="Simulated" />
          </div>
          <p className="text-sm text-muted-foreground">
            {attacks.injected.toLocaleString("en")} dishonest submissions generated from the plot
            records (seed {checks.seed}) and sent through the same checks as real ones.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Outcome</TableHead>
                <TableHead className="text-right">Submissions</TableHead>
                <TableHead className="text-right">Share</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(
                [
                  ["Rejected", attacks.rejected],
                  ["Flagged for review", attacks.review],
                  ["Got through", attacks.missed],
                ] as const
              ).map(([label, n]) => (
                <TableRow key={label}>
                  <TableCell className="font-medium">{label}</TableCell>
                  <TableCell className="text-right">{n.toLocaleString("en")}</TableCell>
                  <TableCell className="text-right">{share(n, attacks.injected)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-sm text-muted-foreground">
            False alarms: {attacks.falseAlarms.toLocaleString("en")} of{" "}
            {attacks.controlRecords.toLocaleString("en")} genuine records (
            {share(attacks.falseAlarms, attacks.controlRecords)}).{" "}
            <Link href="/simulator" className="text-primary underline">
              Open the attack simulator
            </Link>
          </p>
        </Card>
        <Chart
          title="Assistant answers by question type"
          description={`${String(assistant.correct)} of ${String(assistant.asked)} evaluation questions answered correctly. Each bar is the share correct for one type.`}
          source="Fixed evaluation set in the assistant package, run on each page load"
          option={scores.option}
          table={scores.table}
          filename="assistant-evaluation"
        />
      </div>
      <p className="text-sm text-muted-foreground">
        The full question list and every miss are on the{" "}
        <Link href="/assistant#evaluation" className="text-primary underline">
          assistant page
        </Link>
        .
      </p>
    </>
  );
}
