import type { EChartsCoreOption } from "echarts/core";
import type { DataTable } from "../components/Chart";
import { POSITIONS, dashPlots, type DashPlot } from "./dashboard-data";
import { report } from "./estimates";
import { boxStats, histogram, median } from "./stats";

export interface Built {
  readonly option: EChartsCoreOption;
  readonly table: DataTable;
}

const INK = "#1b2a24";
const MUTED = "#55645d";
const LINE = "#d5dcd8";
const ACCENT = "#1f5c46";
const WARN = "#b3261e";

const fmt = (v: number): string => Math.round(v).toLocaleString("en");
const dim = (selected: string | null, site: string): number =>
  selected === null || selected === site ? 1 : 0.3;

const axisName = (name: string) => ({
  name,
  nameLocation: "middle" as const,
  nameGap: 34,
  nameTextStyle: { color: MUTED },
});
const grid = { left: 64, right: 24, top: 36, bottom: 56, containLabel: true };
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

function diagonal(): [number, number][] {
  const values = dashPlots.flatMap((p) => [p.observed, p.point]).filter((v) => v > 0);
  return [
    [Math.min(...values), Math.min(...values)],
    [Math.max(...values), Math.max(...values)],
  ];
}

export function predictedVsObserved(visible: readonly DashPlot[]): Built {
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

export function residuals(visible: readonly DashPlot[]): Built {
  const errors = visible.map((p) => Math.log1p(p.point) - Math.log1p(p.observed));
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
        { type: "bar", barCategoryGap: "8%", data: h.counts, itemStyle: { color: "#0072b2" } },
      ],
    },
    table: {
      columns: ["Error (bin centre)", "Plots"],
      rows: labels.map((v, i) => [Number(v.toFixed(2)), h.counts[i] ?? 0]),
    },
  };
}

export function byAge(visible: readonly DashPlot[]): Built {
  return {
    option: {
      grid,
      tooltip: {
        formatter: (p: { data: [number, number, string] }) =>
          `${p.data[2]}<br/>Age ${String(p.data[0])} years<br/>Index ${fmt(p.data[1])}`,
      },
      legend: { top: 0 },
      xAxis: {
        type: "value",
        ...axisName("Stand age (years)"),
        splitLine: { lineStyle: { color: LINE } },
      },
      yAxis: logAxis("Structure index (cm2 m)", 72),
      series: POSITIONS.map((position) => ({
        name: position,
        type: "scatter",
        symbolSize: 7,
        data: visible.filter((p) => p.position === position).map((p) => [p.age, p.observed, p.id]),
      })),
    },
    table: {
      columns: ["Plot", "Site", "Position", "Age (years)", "Structure index"],
      rows: visible.map((p) => [p.id, p.site, p.position, p.age, Math.round(p.observed)]),
    },
  };
}

export function heat(visible: readonly DashPlot[]): Built {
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
        formatter: (p: { data: [number, number, number] }) =>
          `${sites[p.data[1]] ?? ""}, ${POSITIONS[p.data[0]] ?? ""}<br/>Median index ${fmt(p.data[2])}`,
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
        inRange: { color: ["#e6efea", "#1f5c46"] },
        formatter: (v: number) => `${String(Math.round(v / 1000))}k`,
      },
      series: [
        {
          type: "heatmap",
          data: cells,
          label: {
            show: true,
            formatter: (p: { data: number[] }) => `${String(Math.round((p.data[2] ?? 0) / 1000))}k`,
          },
        },
      ],
    },
    table: {
      columns: ["Site", "Position", "Median structure index"],
      rows: cells.map((c) => [sites[c[1]] ?? "", POSITIONS[c[0]] ?? "", c[2]]),
    },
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
          itemStyle: { color: "#dcebe5", borderColor: ACCENT },
        },
        {
          type: "scatter",
          symbolSize: 5,
          itemStyle: { color: ACCENT },
          data: stats.flatMap((s, i) => s.outliers.map((v) => [i, v])),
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
