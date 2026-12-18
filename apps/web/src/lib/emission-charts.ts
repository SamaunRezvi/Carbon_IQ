import type { Interval, Result, SourceKey } from "@carbon-iq/simulator/emissions";
import type { Built } from "./charts";

const MUTED = "#56695e";
const LINE = "#dfe5dc";
const INK = "#17261e";
const EMIT = "#d55e00";
const REMOVE = "#009e73";

export const SOURCE_LABEL: Record<SourceKey, string> = {
  kiln: "Brick kiln",
  paddy: "Rice paddy",
  boiler: "Factory boiler",
  mangrove: "Mangrove (removal)",
};

/** Tonnes CO2e with as many decimals as small amounts need. */
export function tonnes(v: number): string {
  const digits = Math.abs(v) < 10 ? 2 : Math.abs(v) < 1000 ? 1 : 0;
  return v.toLocaleString("en", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export const between = (i: Interval): string => `${tonnes(i.low)} to ${tonnes(i.high)}`;

interface Row {
  readonly key: SourceKey | "net";
  readonly label: string;
  readonly signed: Interval;
  readonly color: string;
}

function rows(result: Result): Row[] {
  const flip = (i: Interval): Interval => ({ point: -i.point, low: -i.high, high: -i.low });
  return [
    ...result.sources.map((s): Row => ({
      key: s.key,
      label: SOURCE_LABEL[s.key],
      signed: s.kind === "removal" ? flip(s.co2e) : s.co2e,
      color: s.kind === "removal" ? REMOVE : EMIT,
    })),
    { key: "net", label: "Net", signed: result.net, color: INK },
  ];
}

/**
 * Each source's yearly figure with its 95% interval: emissions to the right of zero, the
 * mangrove removal to the left, and the net below them.
 */
export function emissionRanges(result: Result): Built {
  const list = rows(result);
  const labels = list.map((r) => r.label);
  return {
    option: {
      grid: {
        // The labels sit inside the grid, so no extra margin: narrow phones keep room to plot.
        left: 8,
        right: 24,
        top: 24,
        bottom: 56,
        outerBoundsMode: "same" as const,
        outerBoundsContain: "axisLabel" as const,
      },
      tooltip: {
        trigger: "item",
        formatter: (p: { dataIndex: number }) => {
          const r = list[p.dataIndex];
          if (r === undefined) return "";
          return `${r.label}<br/>${tonnes(r.signed.point)} t CO2e a year<br/>95% interval ${between(r.signed)}`;
        },
      },
      xAxis: {
        type: "value",
        name: "t CO2e per year (simulated)",
        nameLocation: "middle",
        nameGap: 32,
        nameTextStyle: { color: MUTED },
        splitLine: { lineStyle: { color: LINE } },
        axisLabel: { hideOverlap: true },
      },
      yAxis: {
        type: "category",
        data: labels,
        inverse: true,
        axisLabel: { color: MUTED },
      },
      series: [
        {
          name: "95% interval",
          type: "boxplot",
          boxWidth: [10, 22],
          data: list.map((r) => ({
            name: r.label,
            value: [r.signed.low, r.signed.low, r.signed.point, r.signed.high, r.signed.high],
            itemStyle: { color: `${r.color}33`, borderColor: r.color, borderWidth: 1.5 },
          })),
          markLine: {
            silent: true,
            symbol: "none",
            label: { show: false },
            lineStyle: { color: INK, type: "solid", width: 1 },
            data: [{ xAxis: 0 }],
          },
        },
        {
          name: "Published values",
          type: "scatter",
          symbol: "diamond",
          symbolSize: 11,
          data: list.map((r) => ({
            name: r.label,
            value: [r.signed.point, r.label],
            itemStyle: { color: r.color },
          })),
        },
      ],
    },
    table: {
      columns: [
        "Source (simulated)",
        "t CO2e per year at published values",
        "95% interval low",
        "95% interval high",
      ],
      rows: list.map((r) => [
        r.label,
        Number(r.signed.point.toFixed(3)),
        Number(r.signed.low.toFixed(3)),
        Number(r.signed.high.toFixed(3)),
      ]),
    },
  };
}

/** The key of the row a click landed on, for scrolling to that source's method. */
export function rowKey(result: Result, index: number): SourceKey | "net" | null {
  return rows(result)[index]?.key ?? null;
}
