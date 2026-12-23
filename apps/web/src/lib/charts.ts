import type { EChartsCoreOption } from "echarts/core";
import type { DataTable } from "../components/Chart";
import { POSITIONS, dashPlots, type DashPlot } from "./dashboard-data";
import { report } from "./estimates";
import type { MeasurementStep } from "./measurement-value";
import { PALETTE } from "../components/Chart";
import { boxStats, histogram, median } from "./stats";

export interface Built {
  readonly option: EChartsCoreOption;
  readonly table: DataTable;
}

const INK = "#17261e";
const MUTED = "#56695e";
const LINE = "#dfe5dc";
const ACCENT = "#1f5a40";
const WARN = "#b3261e";

const PALETTE_AT = (i: number): string => PALETTE[i % PALETTE.length] ?? "#0072b2";
const fmt = (v: number): string => Math.round(v).toLocaleString("en");
const dim = (selected: string | null, site: string): number =>
  selected === null || selected === site ? 1 : 0.3;

const axisName = (name: string) => ({
  name,
  nameLocation: "middle" as const,
  nameGap: 34,
  nameTextStyle: { color: MUTED },
});
const grid = {
  left: 64,
  right: 24,
  top: 36,
  bottom: 56,
  outerBoundsMode: "same" as const,
  outerBoundsContain: "axisLabel" as const,
};
const gridRotated = { ...grid, top: 48, bottom: 84 };
const siteLabels = { interval: 0, rotate: 35 };
const logAxis = (name: string, gap = 34) => ({
  type: "log" as const,
  ...axisName(name),
  nameGap: gap,
  axisLabel: { formatter: (v: number) => fmt(v) },
  splitLine: { lineStyle: { color: LINE } },
});

export function reliability(selected: string | null): Built {
  const sites = report.sites;
  return {
    option: {
      grid: gridRotated,
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      xAxis: { type: "category", data: sites.map((s) => s.site), axisLabel: siteLabels },
      yAxis: { type: "value", max: 100, axisLabel: { formatter: "{value}%" } },
      series: [
        {
          name: "Bound held (%)",
          type: "bar",
          itemStyle: { color: ACCENT },
          data: sites.map((s) => ({
            value: Number((s.coverage * 100).toFixed(1)),
            itemStyle: {
              color: s.coverage < report.level ? WARN : ACCENT,
              opacity: dim(selected, s.site),
            },
          })),
          markLine: {
            symbol: "none",
            label: { formatter: `Target ${String(report.level * 100)}%`, position: "insideEndTop" },
            lineStyle: { color: INK, type: "solid" },
            data: [{ yAxis: report.level * 100 }],
          },
        },
        {
          name: "Median share withheld (%)",
          type: "bar",
          itemStyle: { color: "#e69f00" },
          data: sites.map((s) => ({
            value: Number((s.medianHaircut * 100).toFixed(1)),
            itemStyle: { color: "#e69f00", opacity: dim(selected, s.site) },
          })),
        },
      ],
    },
    table: {
      columns: ["Site", "Plots", "Bound held (%)", "Median share withheld (%)"],
      rows: sites.map((s) => [
        s.site,
        s.plots,
        Number((s.coverage * 100).toFixed(1)),
        Number((s.medianHaircut * 100).toFixed(1)),
      ]),
    },
  };
}

export function ranges(selected: string | null): Built {
  const rows = report.sites.map((s) => {
    const own = report.plots.filter((p) => p.site === s.site);
    return {
      site: s.site,
      lower: median(own.map((p) => p.lower)),
      point: median(own.map((p) => p.point)),
    };
  });
  return {
    option: {
      grid: gridRotated,
      tooltip: {
        trigger: "axis",
        formatter: (params: { dataIndex: number }[]) => {
          const row = rows[params[0]?.dataIndex ?? 0];
          return row === undefined
            ? ""
            : `${row.site}<br/>Estimate ${fmt(row.point)}<br/>Lower bound ${fmt(row.lower)}`;
        },
      },
      xAxis: { type: "category", data: rows.map((r) => r.site), axisLabel: siteLabels },
      yAxis: {
        type: "value",
        name: "Median per plot (cm2 m)",
        axisLabel: { formatter: (v: number) => fmt(v) },
      },
      series: [
        {
          type: "bar",
          stack: "range",
          itemStyle: { color: "transparent" },
          data: rows.map((r) => r.lower),
        },
        {
          type: "bar",
          stack: "range",
          data: rows.map((r) => ({
            value: r.point - r.lower,
            itemStyle: { color: "#0072b2", opacity: dim(selected, r.site) },
          })),
        },
      ],
    },
    table: {
      columns: ["Site", "Median lower bound", "Median estimate"],
      rows: rows.map((r) => [r.site, Math.round(r.lower), Math.round(r.point)]),
    },
  };
}

/** The plot picked on any chart, ringed on the charts that show single plots. */
function pickedSeries(points: [number, number, string][]) {
  return {
    name: "Picked plot",
    type: "scatter" as const,
    symbolSize: 16,
    z: 5,
    itemStyle: { color: "rgba(0,0,0,0)", borderColor: WARN, borderWidth: 2.5 },
    data: points,
  };
}

function diagonal(): [number, number][] {
  const values = dashPlots.flatMap((p) => [p.observed, p.point]).filter((v) => v > 0);
  return [
    [Math.min(...values), Math.min(...values)],
    [Math.max(...values), Math.max(...values)],
  ];
}

export function predictedVsObserved(
  visible: readonly DashPlot[],
  picked: string | null = null,
): Built {
  const ringed = visible.filter((p) => p.id === picked);
  return {
    option: {
      grid,
      tooltip: {
        formatter: (p: { data: [number, number, string] }) =>
          `${p.data[2]}<br/>Measured ${fmt(p.data[0])}<br/>Predicted ${fmt(p.data[1])}`,
      },
      xAxis: logAxis("Measured (cm2 m)"),
      yAxis: logAxis("Predicted (cm2 m)", 72),
      series: [
        { type: "scatter", symbolSize: 7, data: visible.map((p) => [p.observed, p.point, p.id]) },
        pickedSeries(ringed.map((p) => [p.observed, p.point, p.id])),
        {
          type: "line",
          data: diagonal(),
          showSymbol: false,
          silent: true,
          lineStyle: { color: MUTED, type: "dashed", width: 1 },
        },
      ],
    },
    table: {
      columns: ["Plot", "Site", "Measured", "Predicted"],
      rows: visible.map((p) => [p.id, p.site, Math.round(p.observed), Math.round(p.point)]),
    },
  };
}

/** Prediction error of one plot on the log scale: above 0 means the model guessed too high. */
export const predictionError = (p: DashPlot): number =>
  Math.log1p(p.point) - Math.log1p(p.observed);

/** The plots whose prediction error falls in one bar of the error chart. */
export function plotsInErrorBin(
  plots: readonly DashPlot[],
  edges: readonly number[],
  bin: number,
): DashPlot[] {
  const low = edges[bin] ?? Number.NaN;
  const high = edges[bin + 1] ?? Number.NaN;
  const last = bin === edges.length - 2;
  return plots.filter((p) => {
    const e = predictionError(p);
    return e >= low && (last ? e <= high : e < high);
  });
}

export function residuals(
  visible: readonly DashPlot[],
  chosenBin: number | null = null,
): Built & { readonly edges: readonly number[] } {
  const errors = visible.map(predictionError);
  const h = histogram(errors, 14);
  const labels = h.counts.map((_, i) => ((h.edges[i] ?? 0) + (h.edges[i + 1] ?? 0)) / 2);
  return {
    option: {
      grid,
      tooltip: { trigger: "axis" },
      xAxis: {
        type: "category",
        data: labels.map((v) => v.toFixed(2)),
        ...axisName("Prediction error on the log scale (above 0 means too high)"),
        axisLabel: { interval: 1 },
      },
      yAxis: { type: "value", name: "Plots", minInterval: 1 },
      series: [
        {
          type: "bar",
          barCategoryGap: "8%",
          data: h.counts.map((n, i) => ({
            value: n,
            itemStyle: {
              color: chosenBin === null || chosenBin === i ? "#0072b2" : "#b8d3e8",
            },
          })),
        },
      ],
    },
    table: {
      columns: ["Error (bin centre)", "Plots"],
      rows: labels.map((v, i) => [Number(v.toFixed(2)), h.counts[i] ?? 0]),
    },
    edges: h.edges,
  };
}

export function byAge(visible: readonly DashPlot[], picked: string | null = null): Built {
  const ringed = visible.filter((p) => p.id === picked);
  return {
    option: {
      grid,
      tooltip: {
        formatter: (p: { data: [number, number, string] }) =>
          `${p.data[2]}<br/>Age ${String(p.data[0])} years<br/>Index ${fmt(p.data[1])}`,
      },
      legend: { top: 0, data: [...POSITIONS] },
      xAxis: {
        type: "value",
        ...axisName("Stand age (years)"),
        splitLine: { lineStyle: { color: LINE } },
      },
      yAxis: logAxis("Structure index (cm2 m)", 72),
      series: [
        ...POSITIONS.map((position) => ({
          name: position,
          type: "scatter",
          symbolSize: 7,
          data: visible
            .filter((p) => p.position === position)
            .map((p) => [p.age, p.observed, p.id]),
        })),
        pickedSeries(ringed.map((p) => [p.age, p.observed, p.id])),
      ],
    },
    table: {
      columns: ["Plot", "Site", "Position", "Age (years)", "Structure index"],
      rows: visible.map((p) => [p.id, p.site, p.position, p.age, Math.round(p.observed)]),
    },
  };
}

function compact(v: number): string {
  return Math.abs(v) >= 1000 ? `${String(Math.round(v / 100) / 10)}k` : String(Math.round(v));
}

export function heat(
  visible: readonly DashPlot[],
  chosen: { readonly site: string; readonly position: string } | null = null,
): Built & { readonly sites: readonly string[] } {
  const sites = [...new Set(visible.map((p) => p.site))].sort();
  const cells: [number, number, number][] = [];
  sites.forEach((site, y) => {
    POSITIONS.forEach((position, x) => {
      const own = visible.filter((p) => p.site === site && p.position === position);
      if (own.length > 0) cells.push([x, y, Math.round(median(own.map((p) => p.observed)))]);
    });
  });
  const values = cells.map((c) => c[2]);
  return {
    option: {
      grid: { ...grid, left: 96, bottom: 64 },
      tooltip: {
        formatter: (p: { value: [number, number, number] }) =>
          `${sites[p.value[1]] ?? ""}, ${POSITIONS[p.value[0]] ?? ""}<br/>Median index ${fmt(p.value[2])}`,
      },
      xAxis: { type: "category", data: [...POSITIONS], splitArea: { show: true } },
      yAxis: { type: "category", data: sites, splitArea: { show: true } },
      visualMap: {
        min: Math.min(...values, 0),
        max: Math.max(...values, 1),
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 140,
        inRange: { color: ["#e6efe4", "#1f5a40"] },
        formatter: (v: number) => compact(v),
      },
      series: [
        {
          type: "heatmap",
          data: cells.map((c) => ({
            value: c,
            itemStyle:
              chosen !== null && sites[c[1]] === chosen.site && POSITIONS[c[0]] === chosen.position
                ? { borderColor: WARN, borderWidth: 3 }
                : {},
          })),
          label: {
            show: true,
            formatter: (p: { value: number[] }) => compact(p.value[2] ?? 0),
          },
        },
      ],
    },
    table: {
      columns: ["Site", "Position", "Median structure index"],
      rows: cells.map((c) => [sites[c[1]] ?? "", POSITIONS[c[0]] ?? "", c[2]]),
    },
    sites,
  };
}

export function boxBySite(visible: readonly DashPlot[]): Built {
  const sites = [...new Set(visible.map((p) => p.site))].sort();
  const stats = sites.map((site) =>
    boxStats(visible.filter((p) => p.site === site).map((p) => p.observed)),
  );
  return {
    option: {
      grid: gridRotated,
      tooltip: { trigger: "item" },
      xAxis: { type: "category", data: sites, axisLabel: siteLabels },
      yAxis: logAxis("Structure index (cm2 m)", 72),
      series: [
        {
          type: "boxplot",
          data: stats.map((s) => [s.whiskers[0], s.q1, s.median, s.q3, s.whiskers[1]]),
          itemStyle: { color: "#d9e8d9", borderColor: ACCENT },
        },
        {
          type: "scatter",
          symbolSize: 5,
          itemStyle: { color: ACCENT },
          // Each unusual plot carries its identifier, so clicking it picks that plot.
          data: stats.flatMap((s, i) =>
            s.outliers.map((v) => [
              i,
              v,
              visible.find((p) => p.site === sites[i] && p.observed === v)?.id ?? "",
            ]),
          ),
        },
      ],
    },
    table: {
      columns: ["Site", "Low whisker", "Q1", "Median", "Q3", "High whisker", "Outliers"],
      rows: sites.map((site, i) => {
        const s = stats[i];
        return [
          site,
          Math.round(s?.whiskers[0] ?? 0),
          Math.round(s?.q1 ?? 0),
          Math.round(s?.median ?? 0),
          Math.round(s?.q3 ?? 0),
          Math.round(s?.whiskers[1] ?? 0),
          s?.outliers.length ?? 0,
        ];
      }),
    },
  };
}

export function siteProfile(selected: string | null): Built {
  const maxPlots = Math.max(...report.sites.map((s) => s.plots));
  const ageRange = (site: string): number => {
    const ages = dashPlots.filter((p) => p.site === site).map((p) => p.age);
    return ages.length === 0 ? 0 : Math.max(...ages) - Math.min(...ages);
  };
  const maxRange = Math.max(...report.sites.map((s) => ageRange(s.site)), 1);
  const rows = report.sites.map((s) => ({
    site: s.site,
    values: [
      Number((s.coverage * 100).toFixed(1)),
      Number(((1 - s.medianHaircut) * 100).toFixed(1)),
      Number(((s.plots / maxPlots) * 100).toFixed(1)),
      Number(((ageRange(s.site) / maxRange) * 100).toFixed(1)),
      Number(
        (
          (new Set(dashPlots.filter((p) => p.site === s.site).map((p) => p.position)).size /
            POSITIONS.length) *
          100
        ).toFixed(1),
      ),
    ],
  }));
  const axes = ["Bound held", "Share kept", "Number of plots", "Age range", "Tidal positions"];
  return {
    option: {
      tooltip: {},
      legend: { top: 0, type: "scroll" },
      radar: {
        radius: "56%",
        center: ["50%", "58%"],
        indicator: axes.map((name) => ({ name, max: 100 })),
        axisName: { color: INK, formatter: (name?: string) => (name ?? "").replace(" ", "\n") },
        splitArea: { show: false },
        splitLine: { lineStyle: { color: LINE } },
      },
      series: [
        {
          type: "radar",
          data: rows.map((r) => ({
            name: r.site,
            value: r.values,
            lineStyle: { width: selected === r.site ? 3 : 1.5, opacity: dim(selected, r.site) },
            itemStyle: { opacity: dim(selected, r.site) },
            areaStyle: { opacity: selected === r.site ? 0.2 : 0 },
          })),
        },
      ],
    },
    table: {
      columns: ["Site", ...axes.map((a) => `${a} (0 to 100)`)],
      rows: rows.map((r) => [r.site, ...r.values]),
    },
  };
}

export interface CompositionWords {
  readonly plots: string;
  readonly sold: string;
  readonly soldByYou: string;
  readonly ownedByYou: string;
}

const COMPOSITION_WORDS: CompositionWords = {
  plots: "plots",
  sold: "sold",
  soldByYou: "you sold",
  ownedByYou: "you own",
};

/**
 * Plots by site and tidal position. `marks` says which plots are sold, and which of those the
 * signed-in person sold or owns, so a block can say so.
 */
export function composition(
  visible: readonly DashPlot[],
  marks: Readonly<Record<string, "sold" | "sold_by_you" | "owned_by_you">> = {},
  words: CompositionWords = COMPOSITION_WORDS,
): Built {
  const sites = [...new Set(visible.map((p) => p.site))].sort();
  const data = sites.map((site, i) => ({
    name: site,
    itemStyle: { color: PALETTE_AT(i) },
    children: POSITIONS.map((position) => {
      const here = visible.filter((p) => p.site === site && p.position === position);
      const kinds = here.map((p) => marks[p.id]);
      return {
        name: position,
        value: here.length,
        sold: kinds.filter((k) => k !== undefined).length,
        soldByYou: kinds.filter((k) => k === "sold_by_you").length,
        ownedByYou: kinds.filter((k) => k === "owned_by_you").length,
      };
    }).filter((c) => c.value > 0),
  }));
  interface Cell {
    name: string;
    value: number;
    data?: { sold?: number; soldByYou?: number; ownedByYou?: number };
    treePathInfo: { name: string }[];
  }
  return {
    option: {
      tooltip: {
        formatter: (p: Cell) => {
          const extra = [
            [p.data?.sold, words.sold],
            [p.data?.soldByYou, words.soldByYou],
            [p.data?.ownedByYou, words.ownedByYou],
          ]
            .filter(([n]) => typeof n === "number" && n > 0)
            .map(([n, w]) => `${String(n)} ${String(w)}`);
          const where = p.treePathInfo
            .map((n) => n.name)
            .filter((n) => n !== "")
            .join(", ");
          return [`${where}: ${String(p.value)} ${words.plots}`, ...extra].join("<br/>");
        },
      },
      series: [
        {
          type: "treemap",
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          left: 8,
          right: 8,
          top: 8,
          bottom: 8,
          label: {
            fontFamily: '"Times New Roman", Times, Tinos, "Noto Serif Bengali", serif',
            fontSize: 14,
            color: "#fff",
            overflow: "truncate",
            formatter: (p: Cell) =>
              (p.data?.sold ?? 0) > 0
                ? `${String(p.value)}\n${String(p.data?.sold)} ${words.sold}`
                : String(p.value),
          },
          levels: [
            {
              itemStyle: { borderColor: "#fff", borderWidth: 3, gapWidth: 3 },
              upperLabel: {
                show: true,
                height: 22,
                color: "#fff",
                fontFamily: '"Times New Roman", Times, Tinos, "Noto Serif Bengali", serif',
                fontWeight: "bold",
              },
            },
            { itemStyle: { borderColor: "#fff", borderWidth: 1, gapWidth: 1 } },
          ],
          data,
        },
      ],
    },
    table: {
      columns: ["Site", "Position", "Plots", "Sold", "Sold by you", "Owned by you"],
      rows: data.flatMap((d) =>
        d.children.map((c) => [d.name, c.name, c.value, c.sold, c.soldByYou, c.ownedByYou]),
      ),
    },
  };
}

export function profiles(visible: readonly DashPlot[], picked: string | null = null): Built {
  const sites = [...new Set(visible.map((p) => p.site))].sort();
  const line = (p: DashPlot) => [
    p.age,
    Math.round(p.observed),
    Math.round(p.point),
    Math.round(p.lower),
    Number((p.haircut * 100).toFixed(1)),
  ];
  return {
    option: {
      tooltip: {},
      legend: { top: 0, type: "scroll", data: sites },
      parallelAxis: [
        { dim: 0, name: "Age (years)" },
        { dim: 1, name: "Measured", type: "log" },
        { dim: 2, name: "Predicted", type: "log" },
        { dim: 3, name: "Lower bound", type: "log" },
        { dim: 4, name: "Withheld (%)" },
      ],
      parallel: { left: 56, right: 56, top: 64, bottom: 24 },
      series: [
        ...sites.map((site) => ({
          name: site,
          type: "parallel",
          lineStyle: { width: 1.2, opacity: picked === null ? 0.5 : 0.25 },
          data: visible.filter((p) => p.site === site).map((p) => ({ name: p.id, value: line(p) })),
        })),
        {
          name: "Picked plot",
          type: "parallel",
          z: 5,
          lineStyle: { width: 3, opacity: 1, color: WARN },
          data: visible.filter((p) => p.id === picked).map((p) => ({ name: p.id, value: line(p) })),
        },
      ],
    },
    table: {
      columns: [
        "Plot",
        "Site",
        "Age (years)",
        "Measured",
        "Predicted",
        "Lower bound",
        "Withheld (%)",
      ],
      rows: visible.map((p) => [
        p.id,
        p.site,
        p.age,
        Math.round(p.observed),
        Math.round(p.point),
        Math.round(p.lower),
        Number((p.haircut * 100).toFixed(1)),
      ]),
    },
  };
}

export function waterfall(visible: readonly DashPlot[]): Built {
  const point = visible.reduce((a, p) => a + p.point, 0);
  const lower = visible.reduce((a, p) => a + p.lower, 0);
  const steps = [
    { name: "Estimate", base: 0, value: point, color: "#0072b2" },
    { name: "Withheld by the bound", base: lower, value: point - lower, color: "#e69f00" },
    { name: "Creditable", base: 0, value: lower, color: ACCENT },
  ];
  return {
    option: {
      grid,
      tooltip: {
        trigger: "axis",
        formatter: (params: { dataIndex: number }[]) => {
          const step = steps[params[0]?.dataIndex ?? 0];
          return step === undefined ? "" : `${step.name}: ${fmt(step.value)}`;
        },
      },
      xAxis: { type: "category", data: steps.map((s) => s.name) },
      yAxis: {
        type: "value",
        name: "Structure index, all plots (cm2 m)",
        nameGap: 64,
        nameLocation: "middle",
        axisLabel: { formatter: (v: number) => `${String(Math.round(v / 1_000_000))}M` },
      },
      series: [
        {
          type: "bar",
          stack: "w",
          itemStyle: { color: "transparent" },
          data: steps.map((s) => s.base),
        },
        {
          type: "bar",
          stack: "w",
          label: {
            show: true,
            position: "inside",
            color: "#fff",
            formatter: (p: { dataIndex: number }) =>
              fmt((steps[p.dataIndex]?.value ?? 0) / 1000) + "k",
          },
          data: steps.map((s) => ({ value: s.value, itemStyle: { color: s.color } })),
        },
      ],
    },
    table: {
      columns: ["Step", "Structure index"],
      rows: steps.map((s) => [s.name, Math.round(s.value)]),
    },
  };
}

export const FLOW_STEPS = ["Estimate", "Withheld by the bound", "Creditable"] as const;
export type FlowStep = (typeof FLOW_STEPS)[number];

/** One step of the estimate-to-creditable chart opened out site by site. */
export function waterfallBySite(visible: readonly DashPlot[], step: FlowStep): Built {
  const sites = [...new Set(visible.map((p) => p.site))].sort();
  const value = (p: DashPlot): number =>
    step === "Estimate" ? p.point : step === "Creditable" ? p.lower : p.point - p.lower;
  const totals = sites.map((site) =>
    visible.filter((p) => p.site === site).reduce((a, p) => a + value(p), 0),
  );
  const colour = step === "Estimate" ? "#0072b2" : step === "Creditable" ? ACCENT : "#e69f00";
  return {
    option: {
      grid: gridRotated,
      tooltip: { trigger: "axis", valueFormatter: (v: number) => fmt(v) },
      xAxis: { type: "category", data: sites, axisLabel: siteLabels },
      yAxis: {
        type: "value",
        name: `${step}, structure index (cm2 m)`,
        nameGap: 64,
        nameLocation: "middle",
        axisLabel: { formatter: (v: number) => `${String(Math.round(v / 1_000_000))}M` },
      },
      series: [{ type: "bar", barMaxWidth: 42, data: totals, itemStyle: { color: colour } }],
    },
    table: {
      columns: ["Site", `${step} (structure index)`],
      rows: sites.map((site, i) => [site, Math.round(totals[i] ?? 0)]),
    },
  };
}

/** One line per site, or only the filtered site, over the number of plots measured. */
function measurementLines(
  steps: readonly MeasurementStep[],
  selected: string | null,
  pick: (s: MeasurementStep) => number,
  axis: string,
  target: number | null,
): Built {
  const shown = steps.filter((s) => selected === null || s.site === selected);
  const sites = [...new Set(shown.map((s) => s.site))].sort();
  const most = Math.max(0, ...shown.map((s) => s.measured));
  return {
    option: {
      grid: { ...grid, top: 64 },
      tooltip: { trigger: "axis", valueFormatter: (v: number) => `${v.toFixed(1)}%` },
      legend: { top: 0, type: "scroll" },
      xAxis: {
        type: "category",
        data: Array.from({ length: most + 1 }, (_, i) => String(i)),
        ...axisName("Plots of the site measured by the auditor"),
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        ...axisName(axis),
        nameGap: 44,
        splitLine: { lineStyle: { color: LINE } },
      },
      series: sites.map((site, i) => ({
        name: site,
        type: "line",
        showSymbol: false,
        // Without symbols a line only answers clicks when asked to.
        triggerEvent: true,
        lineStyle: { width: 1.8 },
        itemStyle: { color: PALETTE_AT(i) },
        data: shown.filter((s) => s.site === site).map((s) => Number((pick(s) * 100).toFixed(1))),
        ...(target === null || i > 0
          ? {}
          : {
              markLine: {
                silent: true,
                symbol: "none",
                label: { formatter: "Target", color: WARN, position: "insideEndTop" },
                lineStyle: { color: WARN, type: "dashed" },
                data: [{ yAxis: target * 100 }],
              },
            }),
      })),
    },
    table: {
      columns: ["Site", "Plots measured", "Withheld (%)", "Bound held on the other plots (%)"],
      rows: shown.map((s) => [
        s.site,
        s.measured,
        Number((s.haircut * 100).toFixed(1)),
        Number((s.coverage * 100).toFixed(1)),
      ]),
    },
  };
}

/** FR-30 panel 6: the share withheld as the auditor measures more plots of a site. */
export function measurementHaircut(
  steps: readonly MeasurementStep[],
  selected: string | null,
): Built {
  return measurementLines(steps, selected, (s) => s.haircut, "Share withheld (%)", null);
}

/** FR-30 panel 6: how often the recalibrated bound holds on the plots not measured. */
export function measurementCoverage(
  steps: readonly MeasurementStep[],
  selected: string | null,
): Built {
  return measurementLines(
    steps,
    selected,
    (s) => s.coverage,
    "Plots at or above the bound (%)",
    report.level,
  );
}
