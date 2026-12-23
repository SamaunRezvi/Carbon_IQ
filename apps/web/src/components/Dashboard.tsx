"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Result as EmissionResult } from "@carbon-iq/simulator/emissions";
import type { AssistantRun, LedgerOverview } from "@carbon-iq/db";
import {
  BellRing,
  Calculator,
  CalendarClock,
  Link2,
  MapPin,
  X,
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
import { Button } from "@/components/ui/button";
import { useMemo, useState } from "react";
import {
  boxBySite,
  byAge,
  composition,
  FLOW_STEPS,
  type FlowStep,
  heat,
  measurementCoverage,
  measurementHaircut,
  predictedVsObserved,
  profiles,
  plotsInErrorBin,
  ranges,
  reliability,
  residuals,
  siteProfile,
  waterfall,
  waterfallBySite,
} from "../lib/charts";
import { POSITIONS, dashPlots, dataQuality, headline } from "../lib/dashboard-data";
import {
  assistantOverTime,
  assistantScores,
  benefitShares,
  consentByStatus,
  entriesOverTime,
  STATE_LABEL,
  unitsByState,
} from "../lib/ledger-charts";
import { between, emissionRanges, tonnes } from "../lib/emission-charts";
import { percent, report, whole } from "../lib/estimates";
import type { MeasurementStep } from "../lib/measurement-value";
import { plots } from "../lib/plots";
import { Chart, type Picked } from "./Chart";
import type { SoldKind } from "@/lib/sold-words";
import { useTr } from "@/components/i18n/tr-provider";
import type { Tr } from "@/lib/messages/workspace";

const MODEL_SOURCE = "estimates.json, from the model service run on the Figshare tree surveys";
const FIELD_SOURCE = "plots.json, from the Figshare tree surveys (Uddin and Lovelock, 2023)";
const ISSUED_STATES = new Set(["issued", "authorized", "retired"]);

/** The main ledger as read on the server, or why it could not be read. */
export type LedgerPanel =
  | {
      readonly ok: true;
      readonly overview: LedgerOverview;
      /** Whether consent and benefit share per plot came with it (signed-in readers only). */
      readonly consentByPlot: boolean;
    }
  | { readonly ok: false; readonly message: string };

/** Value of measurement curves, worked out on the server with the platform's own rules. */
export interface MeasurementPanel {
  readonly steps: readonly MeasurementStep[];
  readonly draws: number;
  /** Measured plots from which a site gets a bound of its own. */
  readonly ownBound: number;
}

const AGE_CLASSES = [
  { key: "all", label: "All ages", holds: () => true },
  { key: "under20", label: "Under 20 years", holds: (a: number) => a < 20 },
  { key: "20to29", label: "20 to 29 years", holds: (a: number) => a >= 20 && a < 30 },
  { key: "30up", label: "30 years and over", holds: (a: number) => a >= 30 },
] as const;
type AgeClass = (typeof AGE_CLASSES)[number]["key"];

const SURVEY_MONTHS = [
  ...new Set(dashPlots.flatMap((p) => (p.surveyed === null ? [] : [p.surveyed.slice(0, 7)]))),
].sort();
const monthName = (month: string): string =>
  new Date(`${month}-01T00:00:00Z`).toLocaleString("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
const SITE_NAMES = new Set(report.sites.map((s) => s.site));
const SELECT = "h-8 rounded-lg border bg-background px-2 text-sm";

/** Plots picked out by clicking a group on one chart: a bin, a cell, a block or a ledger day. */
interface Selection {
  /** The chart it came from, which keeps showing every plot so the choice stays in view. */
  readonly source: string;
  readonly label: string;
  readonly ids: ReadonlySet<string>;
  /** Which bar or cell of the source chart was clicked, so that chart can mark it. */
  readonly key?: string;
}

const CONSENT_KEY: Record<string, string> = {
  Pending: "pending",
  Granted: "granted",
  Withdrawn: "withdrawn",
};

/** "unit.proposed" read as "proposed", for the drill-down labels. */
const eventName = (type: string): string => type.replace(/^unit\./, "");

/** A clicked mark's value, whether ECharts hands over the value itself or a data item. */
function valueOf(data: unknown): unknown {
  return typeof data === "object" && data !== null && "value" in data ? data.value : data;
}

function chainStatus(tr: Tr, overview: LedgerOverview): string {
  const verification = overview.check.verification;
  return !verification.valid
    ? tr("Broken at entry {index}", { index: String(verification.index) })
    : overview.check.batchesValid
      ? tr("Intact")
      : tr("Batch root mismatch");
}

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
  /** The score of each deployed version, from the database, or why it could not be read. */
  readonly history:
    | { readonly ok: true; readonly runs: readonly AssistantRun[]; readonly updatedAt: string }
    | { readonly ok: false; readonly message: string };
}

export function Dashboard({
  ledger,
  checks,
  measurement,
  emissions,
  marks,
}: {
  readonly marks: Readonly<Record<string, SoldKind>>;
  readonly ledger: LedgerPanel;
  readonly checks: PlatformChecks;
  readonly measurement: MeasurementPanel;
  /** The emission simulator run on its starting inputs, worked out on the server. */
  readonly emissions: EmissionResult;
}) {
  const tr = useTr();
  const [site, setSite] = useState<string | null>(null);
  const [ageClass, setAgeClass] = useState<AgeClass>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [creditState, setCreditState] = useState("any");
  const [picked, setPicked] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [flowStep, setFlowStep] = useState<FlowStep | null>(null);
  const router = useRouter();
  const overview = ledger.ok ? ledger.overview : null;
  const statesOf = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const r of overview?.plotStates ?? []) {
      map.set(r.plot, (map.get(r.plot) ?? new Set()).add(r.state));
    }
    return map;
  }, [overview]);
  const base = useMemo(() => {
    const ages = AGE_CLASSES.find((c) => c.key === ageClass) ?? AGE_CLASSES[0];
    return dashPlots.filter(
      (p) =>
        (site === null || p.site === site) &&
        ages.holds(p.age) &&
        (from === "" || (p.surveyed !== null && p.surveyed.slice(0, 7) >= from)) &&
        (to === "" || (p.surveyed !== null && p.surveyed.slice(0, 7) <= to)) &&
        (creditState === "any" ||
          (creditState === "none"
            ? !statesOf.has(p.id)
            : statesOf.get(p.id)?.has(creditState) === true)),
    );
  }, [site, ageClass, from, to, creditState, statesOf]);
  const visible = useMemo(
    () => (selection === null ? base : base.filter((p) => selection.ids.has(p.id))),
    [base, selection],
  );
  /** The plots a chart draws: all filtered plots for the chart a selection came from. */
  const plotsFor = (source: string): readonly (typeof dashPlots)[number][] =>
    selection?.source === source ? base : visible;
  const filtered = site !== null || ageClass !== "all" || from !== "" || to !== "";
  const narrowed = filtered || creditState !== "any" || selection !== null;
  const figures = headline(site);
  const quality = dataQuality();
  const chosen = picked === null ? undefined : dashPlots.find((p) => p.id === picked);

  const reliabilityChart = useMemo(() => reliability(site), [site]);
  const rangeChart = useMemo(() => ranges(site), [site]);
  const calibration = useMemo(() => predictedVsObserved(visible, picked), [visible, picked]);
  const errorPlots = plotsFor("error");
  const errorBin = selection?.source === "error" ? Number(selection.key) : null;
  const error = useMemo(() => residuals(errorPlots, errorBin), [errorPlots, errorBin]);
  const age = useMemo(() => byAge(visible, picked), [visible, picked]);
  const heatPlots = plotsFor("heat");
  const heatKey = selection?.source === "heat" ? (selection.key ?? null) : null;
  const heatmap = useMemo(() => {
    const [cellSite = "", position = ""] = heatKey === null ? [] : heatKey.split("|");
    return heat(heatPlots, heatKey === null ? null : { site: cellSite, position });
  }, [heatPlots, heatKey]);
  const box = useMemo(() => boxBySite(visible), [visible]);
  const spider = useMemo(() => siteProfile(site), [site]);
  const tilePlots = plotsFor("tiles");
  const tiles = useMemo(
    () =>
      composition(tilePlots, marks, {
        plots: tr("plots"),
        sold: tr("sold"),
        soldByYou: tr("you sold"),
        ownedByYou: tr("you own"),
      }),
    [tilePlots, marks, tr],
  );
  const lines = useMemo(() => profiles(visible, picked), [visible, picked]);
  const flow = useMemo(
    () => (flowStep === null ? waterfall(visible) : waterfallBySite(visible, flowStep)),
    [visible, flowStep],
  );
  const withheld = useMemo(() => measurementHaircut(measurement.steps, site), [measurement, site]);
  const held = useMemo(() => measurementCoverage(measurement.steps, site), [measurement, site]);
  const issuedUnits =
    overview === null
      ? null
      : overview.units.filter((u) => ISSUED_STATES.has(u.state)).reduce((n, u) => n + u.count, 0);
  const pickSite = (p: Picked): void => {
    const name = SITE_NAMES.has(p.name) ? p.name : p.seriesName;
    if (SITE_NAMES.has(name)) setSite(name);
  };
  const pickPlot = (p: Picked): void => {
    const value = valueOf(p.data);
    const id: unknown = Array.isArray(value) ? value[2] : undefined;
    if (typeof id === "string" && id !== "") setPicked(id);
    else if (dashPlots.some((d) => d.id === p.name)) setPicked(p.name);
  };
  const pickPlotOrSite = (p: Picked): void => {
    if (SITE_NAMES.has(p.name)) pickSite(p);
    else pickPlot(p);
  };
  /** Ledger selections change the plot charts higher up, so the filter bar comes into view. */
  const select = (next: Selection, scroll = false): void => {
    setSelection(next);
    if (scroll) document.getElementById("filters")?.scrollIntoView({ behavior: "smooth" });
  };
  const pickErrorBin = (p: Picked): void => {
    if (p.dataIndex < 0) return;
    const chosen = plotsInErrorBin(errorPlots, error.edges, p.dataIndex);
    const low = error.edges[p.dataIndex] ?? 0;
    const high = error.edges[p.dataIndex + 1] ?? 0;
    select({
      source: "error",
      label: tr("Prediction error {v} to {v2} on the log scale", {
        v: low.toFixed(2),
        v2: high.toFixed(2),
      }),
      ids: new Set(chosen.map((c) => c.id)),
      key: String(p.dataIndex),
    });
  };
  const pickHeatCell = (p: Picked): void => {
    const value = valueOf(p.data);
    if (!Array.isArray(value)) return;
    const cellSite = heatmap.sites[Number(value[1])];
    const position = POSITIONS[Number(value[0])];
    if (cellSite === undefined || position === undefined) return;
    select({
      source: "heat",
      label: `${cellSite}, ${position}`,
      key: `${cellSite}|${position}`,
      ids: new Set(
        heatPlots.filter((d) => d.site === cellSite && d.position === position).map((d) => d.id),
      ),
    });
  };
  const pickTile = (p: Picked): void => {
    const [tileSite, position] = p.path;
    if (tileSite === undefined) return;
    if (position === undefined) {
      setSite(tileSite);
      return;
    }
    select({
      source: "tiles",
      label: `${tileSite}, ${position}`,
      ids: new Set(
        tilePlots.filter((d) => d.site === tileSite && d.position === position).map((d) => d.id),
      ),
    });
  };
  const pickFlow = (p: Picked): void => {
    if (flowStep === null) {
      const step = FLOW_STEPS.find((s) => s === p.name);
      if (step !== undefined) setFlowStep(step);
    } else if (SITE_NAMES.has(p.name)) {
      setSite(p.name);
      setFlowStep(null);
    }
  };
  const pickUnitState = (p: Picked): void => {
    const key = Object.entries(STATE_LABEL).find(([, label]) => label === p.name)?.[0];
    if (key === undefined) return;
    setCreditState(key);
    document.getElementById("filters")?.scrollIntoView({ behavior: "smooth" });
  };
  const pickLedgerDay = (p: Picked): void => {
    const rows = (overview?.entryPlots ?? []).filter((e) => e.day === p.name);
    if (rows.length === 0) return;
    const kinds = new Map<string, number>();
    for (const r of rows)
      kinds.set(eventName(r.type), (kinds.get(eventName(r.type)) ?? 0) + r.count);
    const told = [...kinds].map(([k, n]) => `${String(n)} ${k}`).join(", ");
    select(
      {
        source: "ledger-day",
        label: tr("Ledger entries on {name}: {told}", { name: p.name, told }),
        ids: new Set(rows.map((r) => r.plot)),
      },
      true,
    );
  };
  const pickConsent = (p: Picked): void => {
    const status = CONSENT_KEY[p.name];
    if (status === undefined) return;
    select(
      {
        source: "consent",
        label: tr("Consent {status}", { status: tr(p.name) }),
        ids: new Set(
          (overview?.plotConsent ?? []).filter((c) => c.status === status).map((c) => c.plot),
        ),
      },
      true,
    );
  };
  const pickShare = (p: Picked): void => {
    if (p.dataIndex < 0) return;
    const bin = p.dataIndex;
    select(
      {
        source: "benefit",
        label: tr("Benefit share {v} to {v2}%", { v: String(bin * 10), v2: String(bin * 10 + 10) }),
        ids: new Set(
          (overview?.plotConsent ?? [])
            .filter((c) => c.status === "granted" && Math.min(9, Math.floor(c.share * 10)) === bin)
            .map((c) => c.plot),
        ),
      },
      true,
    );
  };
  const clear = (): void => {
    setSite(null);
    setAgeClass("all");
    setFrom("");
    setTo("");
    setCreditState("any");
    setSelection(null);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{tr("Analytics")}</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "An overview of the surveyed plots, the estimates and the ledger. Every figure is computed from the stored records shown under each chart.",
          )}
        </p>
      </div>

      <div id="filters" className="scroll-mt-24 space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            {tr("Site")}{" "}
            <select
              className={SELECT}
              value={site ?? ""}
              onChange={(event) => {
                setSite(event.target.value === "" ? null : event.target.value);
              }}
            >
              <option value="">{tr("All sites")}</option>
              {report.sites.map((s) => (
                <option key={s.site} value={s.site}>
                  {s.site}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            {tr("Stand age")}{" "}
            <select
              className={SELECT}
              value={ageClass}
              onChange={(event) => {
                setAgeClass(event.target.value as AgeClass);
              }}
            >
              {AGE_CLASSES.map((c) => (
                <option key={c.key} value={c.key}>
                  {tr(c.label)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            {tr("Surveyed from")}{" "}
            <select
              className={SELECT}
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
              }}
            >
              <option value="">{tr("First survey")}</option>
              {SURVEY_MONTHS.map((m) => (
                <option key={m} value={m}>
                  {monthName(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            {tr("to")}{" "}
            <select
              className={SELECT}
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
              }}
            >
              <option value="">{tr("Last survey")}</option>
              {SURVEY_MONTHS.map((m) => (
                <option key={m} value={m}>
                  {monthName(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            {tr("Credit state")}{" "}
            <select
              className={SELECT}
              value={creditState}
              disabled={overview === null}
              title={overview === null ? tr("The ledger could not be read.") : undefined}
              onChange={(event) => {
                setCreditState(event.target.value);
              }}
            >
              <option value="any">{tr("Any")}</option>
              <option value="none">{tr("No unit yet")}</option>
              {Object.entries(STATE_LABEL).map(([key, label]) => (
                <option key={key} value={key}>
                  {tr(label)}
                </option>
              ))}
            </select>
          </label>
          {narrowed ? (
            <Button type="button" variant="outline" size="sm" onClick={clear}>
              {tr("Clear filters")}
            </Button>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {tr(
            "The site applies to every chart on this page. Stand age, survey month and credit state apply to the charts of single plots; the site-level figures come from the published estimates and follow the site only. Click any chart: a site filters by it, a plot is picked out on every plot chart, and a bar, cell or block selects its plots for the other charts. {length} of {length2} plots shown.",
            { length: visible.length, length2: dashPlots.length },
          )}
        </p>
        {selection === null ? null : (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-md border bg-muted px-2 py-1">
              {tr(
                selection.ids.size === 1
                  ? "Selected: {label} ({size} plot)"
                  : "Selected: {label} ({size} plots)",
                { label: selection.label, size: selection.ids.size },
              )}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelection(null);
              }}
            >
              <X className="size-4" aria-hidden /> {tr("Clear selection")}
            </Button>
          </p>
        )}
      </div>

      {chosen === undefined ? null : (
        <Card className="flex flex-row flex-wrap items-center gap-x-6 gap-y-2 p-4 text-left text-sm">
          <strong className="text-base">{tr("Plot {id}", { id: chosen.id })}</strong>
          <span>
            {tr("{site}, {v}, {age} years", {
              site: chosen.site,
              v: chosen.position.toLowerCase(),
              age: chosen.age,
            })}{" "}
            {chosen.surveyed === null ? "" : `, surveyed ${chosen.surveyed}`}
          </span>
          <span>{tr("Measured {observed}", { observed: whole(chosen.observed) })}</span>
          <span>{tr("Estimate {point}", { point: whole(chosen.point) })}</span>
          <span>{tr("Lower bound {lower}", { lower: whole(chosen.lower) })}</span>
          <span>{tr("Withheld {haircut}", { haircut: percent(chosen.haircut) })}</span>
          <span className="flex flex-wrap gap-3">
            <Link href={`/twin?plot=${chosen.id}`} className="text-primary underline">
              {tr("Open in plot twin")}
            </Link>
            <Link href={`/map?plot=${chosen.id}`} className="text-primary underline">
              {tr("Show on map")}
            </Link>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => {
              setPicked(null);
            }}
          >
            <X className="size-4" aria-hidden /> {tr("Clear pick")}
          </Button>
        </Card>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{tr("Headline Figures")}</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatsCard label={tr("Plots modelled")} value={String(figures.plots)} icon={Calculator} />
          <StatsCard label={tr("Sites")} value={String(figures.sites)} icon={MapPin} />
          <StatsCard
            label={tr("Bound held (target {level})", { level: percent(report.level) })}
            value={percent(figures.coverage)}
            icon={ShieldCheck}
          />
          <StatsCard
            label={tr("Median share withheld")}
            value={percent(figures.medianHaircut)}
            icon={Percent}
          />
          <StatsCard
            label={tr("Credit units issued")}
            value={issuedUnits === null ? "Not available" : issuedUnits.toLocaleString("en")}
            icon={Stamp}
          />
          <StatsCard
            label={tr("Issued at the lower bound (tCO2e)")}
            value={
              overview === null
                ? "Not available"
                : overview.issuedQuantity.toLocaleString("en", { maximumFractionDigits: 1 })
            }
            icon={Scale}
          />
          <StatsCard
            label={tr("Ledger chain check")}
            value={overview === null ? tr("Not available") : chainStatus(tr, overview)}
            icon={Link2}
          />
          <StatsCard
            label={tr("Last site recalibration")}
            value={
              overview === null
                ? "Not available"
                : overview.lastRecalibration === null
                  ? "None since the model run"
                  : overview.lastRecalibration.slice(0, 10)
            }
            icon={CalendarClock}
          />
        </div>
      </section>

      <h2 className="text-xl font-semibold">{tr("Reliability")}</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title={tr("Reliability by site")}
          description={tr(
            "Share of plots at or above the bound, against the target (red: below it), and the share withheld.",
          )}
          source={MODEL_SOURCE}
          option={reliabilityChart.option}
          table={reliabilityChart.table}
          filename="reliability-by-site"
          onPick={pickSite}
        />
        <Chart
          title={tr("Estimate and lower bound by site")}
          description={tr(
            "Each bar spans the median lower bound to the median estimate. A credit uses the bottom.",
          )}
          source={MODEL_SOURCE}
          option={rangeChart.option}
          table={rangeChart.table}
          filename="estimate-and-lower-bound"
          onPick={pickSite}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title={tr("From estimate to creditable amount")}
          description={
            flowStep === null
              ? tr(
                  "The bound withholds part of the estimate. Only the dark bar could back a credit. Totals are over the plots shown. Click a bar to open it site by site.",
                )
              : tr(
                  "{flowStep}, site by site, over the plots shown. Click a site to filter by it.",
                  { flowStep },
                )
          }
          source={MODEL_SOURCE}
          option={flow.option}
          table={flow.table}
          filename="estimate-to-creditable"
          onPick={pickFlow}
          actions={
            flowStep === null ? null : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFlowStep(null);
                }}
              >
                {tr("Back to the totals")}
              </Button>
            )
          }
        />
        <Chart
          title={tr("Site profile")}
          description={tr(
            "Five measures per site on a 0 to 100 scale. A larger, rounder shape is a stronger evidence base.",
          )}
          source={MODEL_SOURCE}
          option={spider.option}
          table={spider.table}
          filename="site-profile"
          height={360}
          onPick={pickSite}
        />
      </div>

      <h2 className="text-xl font-semibold">{tr("Calibration")}</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title={tr("Predicted against measured")}
          description={tr(
            "Each point is one plot, predicted by a model that never saw its site. The dashed line is a perfect match.",
          )}
          source={MODEL_SOURCE}
          option={calibration.option}
          table={calibration.table}
          filename="predicted-vs-measured"
          onPick={pickPlot}
        />
        <Chart
          title={tr("Prediction error")}
          description={tr("How many plots were predicted too low or too high, on the log scale.")}
          source={MODEL_SOURCE}
          option={error.option}
          table={error.table}
          filename="prediction-error"
          onPick={pickErrorBin}
        />
      </div>

      <h2 className="text-xl font-semibold">{tr("Value of Measurement")}</h2>
      <p className="text-sm text-muted-foreground">
        {tr(
          "What measuring more plots of a site does to its bound, worked out on the published survey with the platform's own rules: plots are chosen by stratified random sampling, the site is recalibrated from them as an auditor's recalibration does, and the new bound is checked on the site's plots that were not measured. Each point is the mean of {draws}",
          { draws: measurement.draws },
        )}{" "}
        {tr(
          "draws. Below {ownBound} measured plots a site's own plots can only widen its bound; from {ownBound2} on it gets a bound of its own. These charts follow the site filter only.",
          { ownBound: measurement.ownBound, ownBound2: measurement.ownBound },
        )}
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title={tr("Share withheld as plots are measured")}
          description={tr(
            "One line per site. Lower means more of the estimate could back a credit.",
          )}
          source={MODEL_SOURCE}
          option={withheld.option}
          table={withheld.table}
          filename="value-of-measurement-withheld"
          height={340}
          onPick={pickSite}
        />
        <Chart
          title={tr("Bound held on the plots not measured")}
          description={tr(
            "One line per site, against the target. Higher means the bound is safer.",
          )}
          source={MODEL_SOURCE}
          option={held.option}
          table={held.table}
          filename="value-of-measurement-coverage"
          height={340}
          onPick={pickSite}
        />
      </div>

      <h2 className="text-xl font-semibold">{tr("Field data")}</h2>
      <p className="text-sm text-muted-foreground">
        {tr(
          "The structure index describes tree size (sum of diameter squared times height). It is not a carbon amount.",
        )}
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title={tr("Structure index by stand age")}
          description={tr("One point per plot, split by tidal position.")}
          source={FIELD_SOURCE}
          option={age.option}
          table={age.table}
          filename="structure-by-age"
          onPick={pickPlot}
        />
        <Chart
          title={tr("Median index by site and position")}
          description={tr("Darker cells hold larger trees. Empty cells have no plots.")}
          source={FIELD_SOURCE}
          option={heatmap.option}
          table={heatmap.table}
          filename="index-by-site-and-position"
          onPick={pickHeatCell}
        />
        <Chart
          title={tr("Spread of the index within each site")}
          description={tr("Box: middle half of plots. Line inside: median. Dots: unusual plots.")}
          source={FIELD_SOURCE}
          option={box.option}
          table={box.table}
          filename="index-spread-by-site"
          onPick={pickPlotOrSite}
        />
      </div>

      <h2 className="text-xl font-semibold">{tr("Evidence base")}</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart
          title={tr("Plots by site and position")}
          description={tr(
            "Each block is a group of surveyed plots, with the plot count. Land is landward, Mid is middle, Sea is seaside. Larger blocks mean more evidence.",
          )}
          source={FIELD_SOURCE}
          option={tiles.option}
          table={tiles.table}
          filename="plots-by-site-and-position"
          onPick={pickTile}
        />
        <Chart
          title={tr("Plot profiles")}
          description={tr(
            "Each line is one plot, followed across age, measured value, prediction, lower bound and share withheld. Drag along an axis to select.",
          )}
          source={MODEL_SOURCE}
          option={lines.option}
          table={lines.table}
          filename="plot-profiles"
          height={360}
          onPick={pickPlot}
        />
      </div>

      <h2 className="text-xl font-semibold">{tr("Ledger and Consent")}</h2>
      {overview === null ? (
        <Card className="p-6 text-sm text-muted-foreground">
          {ledger.ok ? null : ledger.message}{" "}
          {tr("The charts above come from the published survey and do not need the database.")}
        </Card>
      ) : (
        <LedgerSection
          overview={overview}
          onUnitState={pickUnitState}
          onDay={pickLedgerDay}
          onConsent={ledger.ok && ledger.consentByPlot ? pickConsent : undefined}
          onShare={ledger.ok && ledger.consentByPlot ? pickShare : undefined}
        />
      )}

      <ChecksSection
        checks={checks}
        onCategory={() => {
          router.push("/assistant#evaluation");
        }}
      />

      <EmissionsSection
        result={emissions}
        onOpen={() => {
          router.push("/emissions");
        }}
      />

      <h2 className="text-xl font-semibold">{tr("Data Sources")}</h2>
      <Card className="p-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Records")}</TableHead>
              <TableHead className="text-right">{tr("Subplots")}</TableHead>
              <TableHead className="text-right">{tr("Missing age")}</TableHead>
              <TableHead className="text-right">{tr("Missing position")}</TableHead>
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
        {tr("{title}. {attribution} Licence {licence}. Retrieved", {
          title: plots.source.title,
          attribution: plots.source.attribution,
          licence: plots.source.licence,
        })}{" "}
        {plots.source.retrievedAt}.{" "}
        <a href={plots.source.url} className="text-primary underline">
          {tr("Dataset page")}
        </a>{" "}
        {tr(
          ". {excluded} subplots were set aside because their recorded position disagrees with the rest of their transect. Plots without an age (the reference site) are not modelled.",
          { excluded: plots.source.excluded },
        )}
      </p>
    </div>
  );
}

function LedgerSection({
  overview,
  onUnitState,
  onDay,
  onConsent,
  onShare,
}: {
  readonly overview: LedgerOverview;
  readonly onUnitState: (picked: Picked) => void;
  readonly onDay: (picked: Picked) => void;
  /** Left out when consent per plot was withheld, so those two charts take no click. */
  readonly onConsent: ((picked: Picked) => void) | undefined;
  readonly onShare: ((picked: Picked) => void) | undefined;
}) {
  const tr = useTr();
  const source = tr("Main ledger in the platform database, read {updatedAt}", {
    updatedAt: stamp(overview.updatedAt),
  });
  const units = unitsByState(overview);
  const entries = entriesOverTime(overview);
  const consent = consentByStatus(overview);
  const shares = benefitShares(overview);
  const total = overview.units.reduce((n, u) => n + u.count, 0);
  const chain = chainStatus(tr, overview);
  const granted = overview.consent.find((c) => c.status === "granted")?.count ?? 0;
  const byPlot =
    onConsent === undefined
      ? tr(
          " Which plot holds which consent is shown to signed-in people whose role an administrator has switched on.",
        )
      : "";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          label={tr("Units on the main ledger")}
          value={total.toLocaleString("en")}
          icon={Stamp}
        />
        <StatsCard
          label={tr("Issued at the lower bound (tCO2e)")}
          value={overview.issuedQuantity.toLocaleString("en", { maximumFractionDigits: 1 })}
          icon={Scale}
        />
        <StatsCard
          label={tr("Chain check, {v} entries", { v: overview.check.entries.toLocaleString("en") })}
          value={chain}
          icon={Link2}
        />
        <StatsCard
          label={tr("Last site recalibration")}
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
          title={tr("Credit units by state")}
          description={
            total === 0
              ? tr(
                  "No unit has been proposed on the main ledger yet. Every state is listed so the scale stays the same as units arrive.",
                )
              : tr(
                  "Each unit moves left to right: proposed, validated, verified, issued, authorised, retired. Red: rejected.",
                )
          }
          source={source}
          option={units.option}
          table={units.table}
          filename="units-by-state"
          onPick={onUnitState}
        />
        <Chart
          title={tr("Ledger entries over time")}
          description={
            overview.entriesByDay.length === 0
              ? tr(
                  "No entries are on the main ledger yet. The chart fills as units are proposed and move through review.",
                )
              : "Bars: entries written that day. Line: running total. Each entry is hash-linked to the one before."
          }
          source={source}
          option={entries.option}
          table={entries.table}
          filename="ledger-entries-over-time"
          empty={tr("No entries yet.")}
          onPick={onDay}
        />
        <Chart
          title={tr("Consent records by status")}
          description={tr(
            overview.projects === 1
              ? "{projects} project registered. A unit can only be issued against granted consent.{byPlot}"
              : "{projects} projects registered. A unit can only be issued against granted consent.{byPlot}",
            { projects: String(overview.projects), byPlot },
          )}
          source={source}
          option={consent.option}
          table={consent.table}
          filename="consent-by-status"
          onPick={onConsent}
        />
        <Chart
          title={tr("Benefit share for landholders")}
          description={
            granted === 0
              ? tr("No consent has been granted yet, so there are no benefit shares to show.")
              : tr(
                  "Share of credit value agreed for the landholder, one count per granted consent.{byPlot}",
                  { byPlot },
                )
          }
          source={source}
          option={shares.option}
          table={shares.table}
          filename="benefit-shares"
          empty={tr("No granted consent yet.")}
          onPick={onShare}
        />
      </div>

      <h3 className="text-lg font-semibold">{tr("Field stations")}</h3>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          label={tr("Stations reporting")}
          value={overview.stations.devices.toLocaleString("en")}
          icon={RadioTower}
        />
        <StatsCard
          label={tr("Messages in the last 24 hours")}
          value={overview.stations.messagesLastDay.toLocaleString("en")}
          icon={CalendarClock}
        />
        <StatsCard
          label={tr("Open alerts (critical)")}
          value={`${String(overview.stations.openAlerts)} (${String(overview.stations.openCritical)})`}
          icon={BellRing}
        />
        <StatsCard
          label={tr("Field checks recorded")}
          value={overview.fieldChecks.toLocaleString("en")}
          icon={ShieldCheck}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {source}.{" "}
        {overview.stations.lastMessage === null
          ? tr("No station message has arrived yet.")
          : tr("Last station message {lastMessage}.", {
              lastMessage: stamp(overview.stations.lastMessage),
            })}{" "}
        {tr("Anyone can check the chain on their own with the")}{" "}
        <a href="/api/export/registry" className="text-primary underline">
          {tr("registry export")}
        </a>{" "}
        {tr(". The")}{" "}
        <Link href="/ledger" className="text-primary underline">
          {tr("ledger page")}
        </Link>{" "}
        {tr("explains the rules.")}
      </p>
    </div>
  );
}

const share = (part: number, whole: number): string =>
  whole === 0 ? "none" : `${((part / whole) * 100).toFixed(1)}%`;

function ChecksSection({
  checks,
  onCategory,
}: {
  readonly checks: PlatformChecks;
  readonly onCategory: (picked: Picked) => void;
}) {
  const tr = useTr();
  const { attacks, assistant } = checks;
  const scores = useMemo(() => assistantScores(assistant.byCategory), [assistant.byCategory]);
  const { history } = checks;
  const overTime = useMemo(() => assistantOverTime(history.ok ? history.runs : []), [history]);
  return (
    <>
      <h2 className="text-xl font-semibold">{tr("Checks on the platform")}</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-4 self-start p-5">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-base">{tr("Attack simulation")}</strong>
            <BasisBadge basis="Simulated" />
          </div>
          <p className="text-sm text-muted-foreground">
            {tr(
              "{v} dishonest submissions generated from the plot records (seed {seed}) and sent through the same checks as real ones.",
              { v: attacks.injected.toLocaleString("en"), seed: checks.seed },
            )}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Outcome")}</TableHead>
                <TableHead className="text-right">{tr("Submissions")}</TableHead>
                <TableHead className="text-right">{tr("Share")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(
                [
                  [tr("Rejected"), attacks.rejected],
                  [tr("Flagged for review"), attacks.review],
                  [tr("Got through"), attacks.missed],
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
            {tr("False alarms: {falseAlarms} of {records} genuine records ({share}).", {
              falseAlarms: attacks.falseAlarms.toLocaleString("en"),
              records: attacks.controlRecords.toLocaleString("en"),
              share: share(attacks.falseAlarms, attacks.controlRecords),
            })}{" "}
            <Link href="/simulator" className="text-primary underline">
              {tr("Open the attack simulator")}
            </Link>
          </p>
        </Card>
        <Chart
          title={tr("Assistant answers by question type")}
          description={tr(
            "{correct} of {asked} evaluation questions answered correctly. Each bar is the share correct for one type.",
            { correct: String(assistant.correct), asked: String(assistant.asked) },
          )}
          source={tr("Fixed evaluation set in the assistant package, run on each page load")}
          option={scores.option}
          table={scores.table}
          filename="assistant-evaluation"
          onPick={onCategory}
        />
      </div>
      {history.ok ? (
        <Chart
          title={tr("Assistant score by deployed version")}
          description={tr(
            "One point per production deploy, scored once on its first analytics request. The score moves only when the code, the questions or the data change. Grounded: every figure and citation in an answer traces back to a tool or passage.",
          )}
          source={`assistant_run table in the platform database, read ${stamp(history.updatedAt)}`}
          option={overTime.option}
          table={overTime.table}
          filename="assistant-score-by-version"
          empty={tr(
            "No production deploy has been scored yet. The first one is stored when this page is opened on it.",
          )}
          onPick={onCategory}
        />
      ) : (
        <Card className="p-6 text-sm text-muted-foreground">
          {tr(
            "{message} The score by deployed version is kept in the database, so it is not shown.",
            { message: history.message },
          )}
        </Card>
      )}
      <p className="text-sm text-muted-foreground">
        {tr("The full question list and every miss are on the")}{" "}
        <Link href="/assistant#evaluation" className="text-primary underline">
          {tr("assistant page")}
        </Link>
        .
      </p>
    </>
  );
}

function EmissionsSection({
  result,
  onOpen,
}: {
  readonly result: EmissionResult;
  readonly onOpen: (picked: Picked) => void;
}) {
  const tr = useTr();
  const built = useMemo(() => emissionRanges(result), [result]);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">{tr("Emission Simulation")}</h2>
        <BasisBadge basis="Simulated" />
      </div>
      <Chart
        title={tr("Emissions by source against the mangrove removal")}
        description={`The emission simulator on its starting inputs, which describe no real kiln, farm, factory or forest. Emitted ${tonnes(result.emissions.point)} t CO2e a year (95% interval ${between(result.emissions)}), removed ${tonnes(result.removals.point)} (${between(result.removals)}), net ${tonnes(result.net.point)} (${between(result.net)}).`}
        source={`Simulation of ${result.draws.toLocaleString("en")} draws (seed ${String(result.seed)}) over cited IPCC and Bangladesh brick sector factors. Simulated figures, not measurements`}
        option={built.option}
        table={built.table}
        filename="emission-simulation"
        height={300}
        onPick={onOpen}
      />
      <p className="text-sm text-muted-foreground">
        {tr("Change the inputs and read every factor and its source on the")}{" "}
        <Link href="/emissions" className="text-primary underline">
          {tr("emission simulator")}
        </Link>
        .
      </p>
    </>
  );
}
