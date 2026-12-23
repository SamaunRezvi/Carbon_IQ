import type { Evidence, ToolResult } from "@carbon-iq/assistant";

/**
 * A chart shown under an assistant reply. It is drawn from the lookups the rule engine made,
 * never from the model's words, so every bar and point is a figure the site itself holds.
 * Text is plain English with {name} places; the chat translates it when it draws the chart.
 */
export interface ReplyChart {
  readonly kind: "line" | "bar";
  readonly title: string;
  readonly values: Readonly<Record<string, string>>;
  readonly description: string;
  readonly source: string;
  /** How the figures were made: shown on the chart so nobody reads an estimate as a count. */
  readonly label: "Measured" | "Estimated" | "Indicative";
  readonly axis: string;
  readonly unit: string;
  readonly categories: readonly string[];
  readonly series: readonly {
    readonly name: string;
    readonly data: readonly number[];
    readonly dashed?: boolean;
  }[];
  /** A goal drawn across the chart, such as the 90% target. */
  readonly target: number | null;
  readonly percent: boolean;
}

/** Charts per reply: more would push the answer itself out of view in the small chat window. */
const MAX = 2;
const MODEL_SOURCE = "estimates.json, from the model service run on the Figshare tree surveys";
const FIELD_SOURCE = "plots.json, from the Figshare tree surveys (Uddin and Lovelock, 2023)";
const STORM_SOURCE = "IBTrACS best-track record (Knapp et al. 2010, NOAA)";

const round = (v: number, places = 1): number => Number(v.toFixed(places));
const years = (horizons: readonly number[]): string[] =>
  horizons.map((h) => (h === 0 ? "Now" : String(h)));

function forecastChart(e: Evidence, site: string | undefined): ReplyChart | null {
  const list =
    site === undefined
      ? e.forecast
      : e.forecast.filter((f) => f.site.toLowerCase() === site.toLowerCase());
  const first = list[0];
  if (first === undefined) return null;
  const common = {
    kind: "line" as const,
    source: first.citation,
    label: "Indicative" as const,
    axis: "Years from now",
    unit: "tCO2e per hectare",
    categories: years(first.horizons),
    target: null,
    percent: false,
  };
  if (list.length === 1) {
    return {
      ...common,
      title: "Credit forecast for {site}",
      values: { site: first.site },
      description:
        "Indicative: the regional growth curve applied to the measured stems, then counted at the lower bound. Assumes the stand is not cut or lost to a storm.",
      series: [
        { name: "Trees and saplings", data: first.tonnes.map((v) => round(v, 0)), dashed: true },
        { name: "Prototype credit at the lower bound", data: first.credit.map((v) => round(v, 0)) },
      ],
    };
  }
  return {
    ...common,
    title: "Credit forecast by site",
    values: {},
    description:
      "Indicative: prototype credit at each site's lower bound, from the regional growth curve. Sites whose bound held too rarely are not offered and not shown.",
    series: list.map((f) => ({ name: f.site, data: f.credit.map((v) => round(v, 0)) })),
  };
}

function plotForecastChart(e: Evidence, id: string): ReplyChart | null {
  const f = e.plotForecast.find((p) => p.id.toLowerCase() === id.toLowerCase());
  const growth = e.forecast[0];
  if (f === undefined) return null;
  return {
    kind: "line",
    title: "Credit forecast for plot {id}",
    values: { id: f.id },
    description:
      "Indicative: the regional growth curve applied to this plot's measured stems, then counted at its site's lower bound.",
    source: growth?.citation ?? MODEL_SOURCE,
    label: "Indicative",
    axis: "Years from now",
    unit: "tCO2e per hectare",
    categories: years(f.horizons),
    series: [
      { name: "Trees and saplings", data: f.tonnes.map((v) => round(v, 0)), dashed: true },
      { name: "Prototype credit at the lower bound", data: f.credit.map((v) => round(v, 0)) },
    ],
    target: null,
    percent: false,
  };
}

function biomassChart(e: Evidence, id: string): ReplyChart | null {
  const b = e.biomass.find((p) => p.id.toLowerCase() === id.toLowerCase());
  if (b === undefined || b.trees + b.saplings === 0) return null;
  return {
    kind: "bar",
    title: "Biomass carbon of plot {id}",
    values: { id: b.id },
    description:
      "Estimated from the measured stems with the equations of Uddin, Abdul Aziz and Lovelock (2023). The equations of the paper give a range around this.",
    source: FIELD_SOURCE,
    label: "Estimated",
    axis: "",
    unit: "Mg C per hectare",
    categories: ["Trees", "Saplings", "Trees and saplings"],
    series: [
      {
        name: "Biomass carbon",
        data: [round(b.treeCarbon), round(b.saplingCarbon), round(b.carbon)],
      },
    ],
    target: null,
    percent: false,
  };
}

function estimateChart(e: Evidence, id: string): ReplyChart | null {
  const p = e.plots.find((x) => x.id.toLowerCase() === id.toLowerCase());
  if (p?.point == null || p.lower == null) return null;
  return {
    kind: "bar",
    title: "Estimate and lower bound for plot {id}",
    values: { id: p.id },
    description:
      "Estimated: the model's point estimate and the lower bound a credit is counted at. The gap is the share withheld.",
    source: MODEL_SOURCE,
    label: "Estimated",
    axis: "",
    unit: "cm2 m",
    categories: ["Point estimate", "Lower bound"],
    series: [{ name: "Structure", data: [round(p.point, 0), round(p.lower, 0)] }],
    target: null,
    percent: false,
  };
}

function calibrationChart(e: Evidence, site: string | undefined): ReplyChart | null {
  const list =
    site === undefined
      ? e.sites
      : e.sites.filter((s) => s.site.toLowerCase() === site.toLowerCase());
  if (list.length === 0) return null;
  return {
    kind: "bar",
    title: "How often the lower bound held, by site",
    values: {},
    description:
      "Estimated: the share of a site's plots whose measured value was at or above the lower bound. The line is the target.",
    source: MODEL_SOURCE,
    label: "Estimated",
    axis: "",
    unit: "%",
    categories: list.map((s) => s.site),
    series: [{ name: "Bound held", data: list.map((s) => round(s.coverage * 100)) }],
    target: round(e.overall.level * 100),
    percent: true,
  };
}

function stormChart(e: Evidence, site: string | undefined): ReplyChart | null {
  const list =
    site === undefined
      ? e.storms
      : e.storms.filter((s) => s.site.toLowerCase() === site.toLowerCase());
  const first = list[0];
  if (first === undefined) return null;
  return {
    kind: "bar",
    title: "Storms that reached each site, {first} to {last}",
    values: { first: String(first.first), last: String(first.last) },
    description:
      "Measured: storm wind radii in the best-track record. Gale force is 34 knots or more, hurricane force 64 knots or more. Wind is not damage.",
    source: STORM_SOURCE,
    label: "Measured",
    axis: "",
    unit: "Storms",
    categories: list.map((s) => s.site),
    series: [
      { name: "Gale force", data: list.map((s) => s.gale.length) },
      { name: "Hurricane force", data: list.map((s) => s.hurricane.length) },
    ],
    target: null,
    percent: false,
  };
}

function unlockChart(e: Evidence, site: string | undefined): ReplyChart | null {
  const list = (
    site === undefined
      ? e.unlock
      : e.unlock.filter((s) => s.site.toLowerCase() === site.toLowerCase())
  ).filter((u) => u.coverageAfter !== null);
  if (list.length === 0) return null;
  return {
    kind: "bar",
    title: "Bound held now and after the extra plots are measured",
    values: {},
    description:
      "Estimated: the site's bound recalibrated on repeated draws of its surveyed plots. Indicative until the plots are measured, checked and issued.",
    source: MODEL_SOURCE,
    label: "Estimated",
    axis: "",
    unit: "%",
    categories: list.map((u) => u.site),
    series: [
      { name: "Bound held now", data: list.map((u) => round(u.coverageNow * 100)) },
      {
        name: "After measuring",
        data: list.map((u) => round((u.coverageAfter ?? 0) * 100)),
      },
    ],
    target: round(e.overall.level * 100),
    percent: true,
  };
}

/** The charts for a reply's lookups, at most one per kind and two in all. */
export function chartsFor(trace: readonly ToolResult[], e: Evidence): ReplyChart[] {
  const out: ReplyChart[] = [];
  const seen = new Set<string>();
  for (const t of trace) {
    if (!t.ok || seen.has(t.tool) || out.length >= MAX) continue;
    seen.add(t.tool);
    const { id = "", site } = t.args;
    const chart =
      t.tool === "get_forecast"
        ? forecastChart(e, site)
        : t.tool === "get_plot_forecast"
          ? plotForecastChart(e, id)
          : t.tool === "get_biomass"
            ? biomassChart(e, id)
            : t.tool === "get_estimate"
              ? estimateChart(e, id)
              : t.tool === "get_calibration" || t.tool === "get_overall"
                ? calibrationChart(e, site)
                : t.tool === "get_storms"
                  ? stormChart(e, site)
                  : t.tool === "get_unlock"
                    ? unlockChart(e, site)
                    : null;
    if (chart !== null) out.push(chart);
  }
  return out;
}
