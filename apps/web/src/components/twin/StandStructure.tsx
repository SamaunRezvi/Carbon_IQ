"use client";

import { Palette } from "lucide-react";
import { useMemo } from "react";
import { Chart, type DataTable } from "@/components/Chart";
import { BasisBadge } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import type { TreeInput } from "@/lib/biomass";
import { type Bin, type ClassSummary, standSummary, structureBins } from "@/lib/stand-structure";
import type { EChartsCoreOption } from "echarts/core";

const TREES = "#0072b2";
const SAPLINGS = "#e69f00";
const one = (v: number | null): string => (v === null ? "-" : v.toFixed(1));
const whole = (v: number): string => Math.round(v).toLocaleString("en");

/** Two classes of stem counted in bins, side by side, with the table behind the chart. */
function histogram(
  bins: readonly Bin[],
  axis: string,
  hasSaplings: boolean,
): { option: EChartsCoreOption; table: DataTable } {
  const labels = bins.map((b) => `${String(b.from)}-${String(b.to)}`);
  const series = [
    { name: "Trees", colour: TREES, data: bins.map((b) => b.trees) },
    ...(hasSaplings
      ? [{ name: "Saplings", colour: SAPLINGS, data: bins.map((b) => b.saplings) }]
      : []),
  ];
  return {
    option: {
      grid: { left: 44, right: 12, top: hasSaplings ? 34 : 14, bottom: 48 },
      ...(hasSaplings ? { legend: { top: 0, data: series.map((s) => s.name) } } : {}),
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      xAxis: {
        type: "category",
        data: labels,
        name: axis,
        nameLocation: "middle",
        nameGap: 30,
        axisTick: { alignWithLabel: true },
        axisLine: { lineStyle: { color: "#9aa5a0" } },
        axisLabel: { color: "#56695e" },
      },
      yAxis: {
        type: "value",
        minInterval: 1,
        axisLabel: { color: "#56695e" },
        splitLine: { lineStyle: { color: "#e6e9e7" } },
      },
      series: series.map((s) => ({
        name: s.name,
        type: "bar",
        data: s.data,
        barGap: "8%",
        barCategoryGap: "18%",
        itemStyle: { color: s.colour, borderRadius: [4, 4, 0, 0] },
      })),
    },
    table: {
      columns: [axis, "Trees", ...(hasSaplings ? ["Saplings"] : [])],
      rows: bins.map((b, i) => [labels[i] ?? "", b.trees, ...(hasSaplings ? [b.saplings] : [])]),
    },
  };
}

function Row({ label, c }: { label: string; c: ClassSummary }) {
  return (
    <tr className="border-t">
      <th scope="row" className="py-1.5 pr-3 text-left font-medium">
        {label}
      </th>
      <td className="py-1.5 pr-3 text-right tabular-nums">{c.stems}</td>
      <td className="py-1.5 pr-3 text-right tabular-nums">{whole(c.perHa)}</td>
      <td className="py-1.5 pr-3 text-right tabular-nums">{one(c.meanDbh)}</td>
      <td className="py-1.5 pr-3 text-right tabular-nums">{one(c.meanHeight)}</td>
      <td className="hidden py-1.5 pr-3 text-right tabular-nums sm:table-cell">{one(c.tallest)}</td>
      <td className="py-1.5 text-right tabular-nums">{c.basalArea.toFixed(2)}</td>
    </tr>
  );
}

/** Mode 4: the stand's structure from its measured stems, beside the 3D stand. */
export function StandStructure({
  plotId,
  trees,
  saplings,
  source,
  onShowColour,
}: {
  readonly plotId: string;
  readonly trees: readonly TreeInput[];
  readonly saplings: readonly TreeInput[];
  readonly source: string;
  /** Turns on the biomass carbon colour in the 3D view and brings the view into sight. */
  readonly onShowColour?: (() => void) | undefined;
}) {
  const summary = standSummary(trees, saplings);
  const hasSaplings = saplings.length > 0;
  const heights = useMemo(
    () => histogram(structureBins(trees, saplings, "height", 1), "Height (m)", hasSaplings),
    [trees, saplings, hasSaplings],
  );
  const diameters = useMemo(
    () =>
      histogram(
        structureBins(trees, saplings, "dbh", 2),
        "Diameter at breast height (cm)",
        hasSaplings,
      ),
    [trees, saplings, hasSaplings],
  );
  const t = summary.trees;
  const s = summary.saplings;
  const tiles: [string, string, string][] = [
    ["Stems per hectare", whole(t.perHa + s.perHa), "trees and saplings"],
    ["Basal area", (t.basalArea + s.basalArea).toFixed(1), "m² ha-1"],
    ["Mean tree diameter", one(t.meanDbh), "cm"],
    ["Mean tree height", one(t.meanHeight), "m"],
  ];

  return (
    <section aria-labelledby="structure-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="structure-title" className="text-sm font-semibold">
          Stand structure
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <BasisBadge basis="Measured" /> counts, means and basal area of the measured stems
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([k, v, unit]) => (
          <div key={k} className="rounded-md border p-3">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {v} <span className="text-xs font-normal text-muted-foreground">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="max-w-3xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="py-1 pr-3 text-left font-normal">Class</th>
              <th className="py-1 pr-3 text-right font-normal">Measured</th>
              <th className="py-1 pr-3 text-right font-normal">Per ha</th>
              <th className="py-1 pr-3 text-right font-normal">Mean diameter (cm)</th>
              <th className="py-1 pr-3 text-right font-normal">Mean height (m)</th>
              <th className="hidden py-1 pr-3 text-right font-normal sm:table-cell">Tallest (m)</th>
              <th className="py-1 text-right font-normal">Basal area (m² ha-1)</th>
            </tr>
          </thead>
          <tbody>
            <Row label="Trees" c={t} />
            <Row label="Saplings" c={s} />
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Per hectare from each class&apos;s own circle: trees from the 10 m circle, saplings from the
        3 m circle. Basal area is the area of each stem&apos;s cross-section at breast height, pi
        D²/4, added up. The charts count the stems measured, so the two classes are not on a
        per-hectare footing there.
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        <Chart
          title="Stems by height"
          description={`Stems measured in plot ${plotId}, in 1 m bins; bar height is the number of stems.`}
          source={source}
          option={heights.option}
          table={heights.table}
          filename={`c671-${plotId}-stems-by-height`}
          height={240}
          empty="No stems are recorded for this plot."
        />
        <Chart
          title="Stems by diameter"
          description={`Stems measured in plot ${plotId}, in 2 cm bins; bar height is the number of stems. Saplings are under 10 cm.`}
          source={source}
          option={diameters.option}
          table={diameters.table}
          filename={`c671-${plotId}-stems-by-diameter`}
          height={240}
          empty="No stems are recorded for this plot."
        />
      </div>
      {onShowColour !== undefined && (
        <Button variant="outline" size="sm" onClick={onShowColour}>
          <Palette /> Colour the 3D stand by biomass carbon
        </Button>
      )}
    </section>
  );
}
