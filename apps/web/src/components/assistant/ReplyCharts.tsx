"use client";

import { useMemo } from "react";
import { Chart } from "@/components/Chart";
import { useTr } from "@/components/i18n/tr-provider";
import type { ReplyChart } from "@/lib/assistant-charts";

const INK = "#1c2a23";

function OneChart({ chart, compact }: { readonly chart: ReplyChart; readonly compact: boolean }) {
  const tr = useTr();
  const categories = useMemo(
    () => chart.categories.map((c) => (c === "Now" ? tr("Now") : c)),
    [chart.categories, tr],
  );
  const option = useMemo(() => {
    const format = (v: unknown): string =>
      typeof v === "number" ? `${v.toLocaleString("en")}${chart.percent ? "%" : ""}` : String(v);
    return {
      textStyle: { fontSize: compact ? 13 : 15, color: INK },
      grid: { left: 8, right: 16, top: chart.series.length > 1 ? 64 : 36, bottom: 8 },
      legend: chart.series.length > 1 ? { top: 0, itemGap: 16 } : undefined,
      tooltip: { trigger: "axis", valueFormatter: format },
      xAxis: {
        type: "category",
        data: categories,
        name: chart.axis,
        nameLocation: "middle",
        nameGap: 28,
        axisLabel: { interval: 0, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        name: chart.unit,
        max: chart.percent ? 100 : undefined,
        axisLabel: { formatter: chart.percent ? "{value}%" : "{value}" },
      },
      series: chart.series.map((s, i) => ({
        name: s.name,
        type: chart.kind,
        data: [...s.data],
        symbolSize: 8,
        lineStyle: { width: 2, type: s.dashed === true ? "dashed" : "solid" },
        barMaxWidth: 40,
        barGap: "8%",
        itemStyle: chart.kind === "bar" ? { borderRadius: [4, 4, 0, 0] } : undefined,
        label:
          chart.kind === "bar"
            ? { show: true, position: "top", formatter: chart.percent ? "{c}%" : "{c}" }
            : undefined,
        markLine:
          i === 0 && chart.target !== null
            ? {
                symbol: "none",
                silent: true,
                lineStyle: { type: "dashed", color: INK, width: 1.5 },
                label: { formatter: `Target: ${String(chart.target)}%`, position: "insideEndTop" },
                data: [{ yAxis: chart.target }],
              }
            : undefined,
      })),
    };
  }, [chart, categories, compact]);
  const table = useMemo(
    () => ({
      columns: [chart.axis === "" ? "" : chart.axis, ...chart.series.map((s) => s.name)],
      rows: categories.map((c, i) => [c, ...chart.series.map((s) => s.data[i] ?? "")]),
    }),
    [chart, categories],
  );
  return (
    <Chart
      title={tr(chart.title, chart.values)}
      description={tr(chart.description)}
      source={chart.source}
      option={option}
      table={table}
      filename="assistant-chart"
      height={compact ? 240 : 300}
    />
  );
}

/** Charts under a reply, drawn from the lookups behind it. Older saved replies have none. */
export function ReplyCharts({
  charts,
  compact,
}: {
  readonly charts: readonly ReplyChart[] | undefined;
  readonly compact: boolean;
}) {
  if (charts === undefined || charts.length === 0) return null;
  return (
    <div className="space-y-2">
      {charts.map((c) => (
        <OneChart key={`${c.title}${JSON.stringify(c.values)}`} chart={c} compact={compact} />
      ))}
    </div>
  );
}
