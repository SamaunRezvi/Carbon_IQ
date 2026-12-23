import type { AttackRow, Layer, Scoreboard } from "@carbon-iq/simulator";
import type { EChartsCoreOption } from "echarts/core";
import type { DataTable } from "../components/Chart";

export interface Built {
  readonly option: EChartsCoreOption;
  readonly table: DataTable;
}

const CAUGHT = "#009e73";
const FLAGGED = "#e69f00";
const MISSED = "#d55e00";
const MUTED = "#56695e";
const LINE = "#dfe5dc";

export const LAYERS: readonly { layer: Layer; label: string }[] = [
  { layer: "schema", label: "Schema and range" },
  { layer: "duplicate", label: "Duplicate" },
  { layer: "window", label: "Survey window" },
  { layer: "model", label: "Model residual" },
  { layer: "learned", label: "Learned detector" },
  { layer: "spatial", label: "Spatial" },
  { layer: "batch", label: "Batch" },
  { layer: "ledger", label: "Ledger rules" },
];

const share = (part: number, whole: number): number =>
  whole === 0 ? 0 : Number(((part / whole) * 100).toFixed(1));

export function radar(rows: readonly AttackRow[]): Built {
  const caught = rows.map((r) => share(r.rejected, r.injected));
  const detected = rows.map((r) => share(r.rejected + r.review, r.injected));
  return {
    option: {
      tooltip: {},
      legend: { top: 0 },
      radar: {
        radius: "52%",
        center: ["50%", "56%"],
        indicator: rows.map((r) => ({ name: r.label, max: 100 })),
        axisName: {
          color: "#17261e",
          formatter: (name?: string) => (name ?? "").replace(" ", "\n"),
        },
        splitArea: { show: false },
        splitLine: { lineStyle: { color: LINE } },
      },
      series: [
        {
          type: "radar",
          data: [
            {
              name: "Caught or flagged",
              value: detected,
              areaStyle: { opacity: 0.18 },
              itemStyle: { color: FLAGGED },
              lineStyle: { color: FLAGGED },
            },
            {
              name: "Caught (rejected)",
              value: caught,
              areaStyle: { opacity: 0.3 },
              itemStyle: { color: CAUGHT },
              lineStyle: { color: CAUGHT },
            },
          ],
        },
      ],
    },
    table: {
      columns: ["Attack", "Caught (%)", "Caught or flagged (%)"],
      rows: rows.map((r, i) => [r.label, caught[i] ?? 0, detected[i] ?? 0]),
    },
  };
}

export function sankey(rows: readonly AttackRow[]): Built {
  const outcomes = [
    { name: "Caught (rejected)", color: CAUGHT, pick: (r: AttackRow) => r.rejected },
    { name: "Flagged for review", color: FLAGGED, pick: (r: AttackRow) => r.review },
    { name: "Missed", color: MISSED, pick: (r: AttackRow) => r.missed },
  ];
  const links = rows.flatMap((r) =>
    outcomes
      .map((o) => ({ source: r.label, target: o.name, value: o.pick(r) }))
      .filter((l) => l.value > 0),
  );
  return {
    option: {
      tooltip: { trigger: "item" },
      series: [
        {
          type: "sankey",
          left: 8,
          right: 120,
          top: 12,
          bottom: 12,
          nodeGap: 10,
          nodeWidth: 14,
          emphasis: { focus: "adjacency" },
          lineStyle: { color: "gradient", opacity: 0.45 },
          label: {
            color: "#17261e",
            fontFamily: '"Times New Roman", Times, Tinos, "Noto Serif Bengali", serif',
          },
          data: [
            ...rows.map((r) => ({ name: r.label })),
            ...outcomes.map((o) => ({ name: o.name, itemStyle: { color: o.color } })),
          ],
          links,
        },
      ],
    },
    table: {
      columns: ["Attack", "Outcome", "Submissions"],
      rows: links.map((l) => [l.source, l.target, l.value]),
    },
  };
}

export function layerHeat(rows: readonly AttackRow[]): Built {
  const cells: [number, number, number][] = [];
  rows.forEach((r, y) => {
    LAYERS.forEach(({ layer }, x) => {
      const count = r.byLayer[layer] ?? 0;
      cells.push([x, y, share(count, r.injected)]);
    });
  });
  return {
    option: {
      grid: { left: 150, right: 24, top: 8, bottom: 96, containLabel: false },
      tooltip: {
        formatter: (p: { data: [number, number, number] }) =>
          `${rows[p.data[1]]?.label ?? ""}<br/>${LAYERS[p.data[0]]?.label ?? ""}: ${String(p.data[2])}% of submissions`,
      },
      xAxis: {
        type: "category",
        data: LAYERS.map((l) => l.label),
        axisLabel: { interval: 0, rotate: 30 },
        splitArea: { show: true },
      },
      yAxis: { type: "category", data: rows.map((r) => r.label), splitArea: { show: true } },
      visualMap: {
        min: 0,
        max: 100,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        calculable: false,
        itemHeight: 140,
        inRange: { color: ["#f1f4ee", "#0072b2"] },
        formatter: (v: number) => `${String(Math.round(v))}%`,
      },
      series: [
        {
          type: "heatmap",
          data: cells,
          label: {
            show: true,
            formatter: (p: { data: number[] }) =>
              (p.data[2] ?? 0) === 0 ? "" : String(Math.round(p.data[2] ?? 0)),
          },
        },
      ],
    },
    table: {
      columns: ["Attack", "Layer", "Submissions it fired on (%)"],
      rows: cells.map((c) => [rows[c[1]]?.label ?? "", LAYERS[c[0]]?.label ?? "", c[2]]),
    },
  };
}

export function curve(
  title: string,
  points: Scoreboard["curves"]["tamper"],
  format: (severity: number) => string,
  falseAlarmPercent: number,
): Built {
  const rates = points.map((p) => share(p.detected, p.injected));
  return {
    option: {
      grid: {
        left: 56,
        right: 24,
        top: 36,
        bottom: 56,
        outerBoundsMode: "same" as const,
        outerBoundsContain: "axisLabel" as const,
      },
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      xAxis: {
        type: "category",
        data: points.map((p) => format(p.severity)),
        name: title,
        nameLocation: "middle",
        nameGap: 32,
        nameTextStyle: { color: MUTED },
      },
      yAxis: { type: "value", min: 0, max: 100, axisLabel: { formatter: "{value}%" } },
      series: [
        {
          name: "Caught or flagged",
          type: "line",
          data: rates,
          symbolSize: 8,
          itemStyle: { color: CAUGHT },
          lineStyle: { color: CAUGHT, width: 2 },
        },
        {
          name: "Genuine records flagged",
          type: "line",
          data: points.map(() => falseAlarmPercent),
          showSymbol: false,
          itemStyle: { color: MISSED },
          lineStyle: { color: MISSED, type: "dashed", width: 1.5 },
        },
      ],
    },
    table: {
      columns: [title, "Injected", "Caught or flagged", "Caught or flagged (%)"],
      rows: points.map((p, i) => [format(p.severity), p.injected, p.detected, rates[i] ?? 0]),
    },
  };
}
