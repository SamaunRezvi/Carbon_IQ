"use client";

import { Clock } from "lucide-react";
import { useMemo, useState } from "react";
import type { EChartsCoreOption } from "echarts/core";
import { Chart, type DataTable } from "@/components/Chart";
import { BasisBadge } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import {
  AGE_RANGE,
  BIOMASS_CURVE,
  GROWTH_PAPER,
  SOIL_LINE,
  band,
  biomassAt,
  soilAt,
} from "@/lib/growth";
import type { StandHistory } from "@/lib/stand-history";
import { useTr } from "@/components/i18n/tr-provider";
import type { Tr } from "@/lib/messages/workspace";

const MODEL = "#0072b2";
const BAND = "rgba(0, 114, 178, 0.14)";
const OTHERS = "#9aa5a0";
const THIS = "#d55e00";
const AT = "#56695e";

const one = (v: number): string => v.toFixed(1);
const ages = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const axes = (tr: Tr, y: string, legend: readonly string[]) => ({
  grid: {
    left: 64,
    right: 24,
    top: 76,
    bottom: 56,
    outerBoundsMode: "same" as const,
    outerBoundsContain: "axisLabel" as const,
  },
  tooltip: { trigger: "item" as const },
  legend: { top: 0, data: [...legend] },
  xAxis: {
    type: "value" as const,
    min: AGE_RANGE[0],
    max: AGE_RANGE[1],
    name: tr("Stand age (years)"),
    nameLocation: "middle" as const,
    nameGap: 32,
  },
  yAxis: {
    type: "value" as const,
    name: y,
    nameLocation: "middle" as const,
    nameGap: 44,
    min: 0,
  },
});

/** Before the survey the curve is solid, after it dashed: only the survey itself was measured. */
function curve(tr: Tr, name: string, survey: number, at: (age: number) => number) {
  const [first, last] = AGE_RANGE;
  const before = ages(first, Math.min(survey, last)).map((a) => [a, at(a)]);
  const after = ages(Math.max(survey, first), last).map((a) => [a, at(a)]);
  return [
    {
      name,
      type: "line",
      data: before,
      symbol: "none",
      lineStyle: { color: MODEL, width: 2 },
      itemStyle: { color: MODEL },
    },
    {
      name: tr("{name}, after the survey", { name }),
      type: "line",
      data: after,
      symbol: "none",
      lineStyle: { color: MODEL, width: 2, type: "dashed" },
      itemStyle: { color: MODEL },
    },
  ];
}

/** Mode 6 of the plot twin: how carbon changes with stand age, from the paper's regional curves. */
export function TimelinePanel({ plotId, history }: { plotId: string; history: StandHistory }) {
  const tr = useTr();
  const { region, age: survey, spread } = history;
  const [age, setAge] = useState(Math.min(Math.max(survey, AGE_RANGE[0]), AGE_RANGE[1]));
  const surveyYear = history.surveyedAt === null ? null : Number(history.surveyedAt.slice(0, 4));
  const planted = surveyYear === null ? null : surveyYear - survey;
  const hasBand = Number.isFinite(spread);
  const [low, high] = hasBand ? band(region, age, spread) : [Number.NaN, Number.NaN];
  const phase =
    age < survey
      ? tr("Before the survey: read back from the regional curve.")
      : age > survey
        ? tr("After the survey: projected on the regional curve.")
        : tr("Survey year: the only measured point.");

  const biomassChart = useMemo((): { option: EChartsCoreOption; table: DataTable } => {
    const range = ages(AGE_RANGE[0], AGE_RANGE[1]);
    const bands = range.map((a) => band(region, a, spread));
    const series: unknown[] = [];
    if (hasBand) {
      series.push(
        {
          name: tr("band floor"),
          type: "line",
          stack: "band",
          data: range.map((a, i) => [a, bands[i]?.[0] ?? 0]),
          symbol: "none",
          lineStyle: { opacity: 0 },
          tooltip: { show: false },
        },
        {
          name: tr("90% of plots"),
          type: "line",
          stack: "band",
          data: range.map((a, i) => [a, (bands[i]?.[1] ?? 0) - (bands[i]?.[0] ?? 0)]),
          symbol: "none",
          lineStyle: { opacity: 0 },
          areaStyle: { color: BAND },
          itemStyle: { color: BAND },
          tooltip: { show: false },
        },
      );
    }
    const [line, dashed] = curve(tr, tr("Regional curve"), survey, (a) => biomassAt(region, a));
    series.push(
      {
        ...line,
        markLine: {
          symbol: "none",
          silent: true,
          label: { formatter: `${String(age)} years` },
          lineStyle: { color: AT, type: "solid" },
          data: [{ xAxis: age }],
        },
      },
      dashed,
      {
        name: tr("{region} plots", { region: tr(region) }),
        type: "scatter",
        data: history.points.map((p) => [p.age, Number(one(p.biomass)), p.plot]),
        itemStyle: { color: OTHERS },
        symbolSize: 7,
      },
      {
        name: plotId,
        type: "scatter",
        data: [[survey, Number(one(history.biomass))]],
        itemStyle: { color: THIS },
        symbol: "diamond",
        symbolSize: 15,
        z: 5,
      },
    );
    return {
      option: {
        ...axes(tr, tr("Biomass carbon (Mg C ha-1)"), [
          ...(hasBand ? [tr("90% of plots")] : []),
          tr("Regional curve"),
          tr("Regional curve, after the survey"),
          tr("{region} plots", { region: tr(region) }),
          plotId,
        ]),
        series,
      },
      table: {
        columns: [
          tr("Stand age"),
          tr("Regional curve"),
          tr("90% of plots, low"),
          tr("90% of plots, high"),
        ],
        rows: range.map((a, i) => [
          a,
          one(biomassAt(region, a)),
          hasBand ? one(bands[i]?.[0] ?? 0) : "",
          hasBand ? one(bands[i]?.[1] ?? 0) : "",
        ]),
      },
    };
  }, [age, hasBand, history, plotId, region, spread, survey]);

  const soilChart = useMemo((): { option: EChartsCoreOption; table: DataTable } => {
    const [line, dashed] = curve(tr, tr("Regional line"), survey, (a) => soilAt(region, a));
    const series: unknown[] = [
      {
        ...line,
        markLine: {
          symbol: "none",
          silent: true,
          label: { formatter: `${String(age)} years` },
          lineStyle: { color: AT, type: "solid" },
          data: [{ xAxis: age }],
        },
      },
      dashed,
      {
        name: tr("{region} plots", { region: tr(region) }),
        type: "scatter",
        data: history.points.flatMap((p) =>
          p.soil === null ? [] : [[p.age, Number(one(p.soil)), p.plot]],
        ),
        itemStyle: { color: OTHERS },
        symbolSize: 7,
      },
    ];
    if (history.soil !== null) {
      series.push({
        name: plotId,
        type: "scatter",
        data: [[survey, Number(one(history.soil))]],
        itemStyle: { color: THIS },
        symbol: "diamond",
        symbolSize: 15,
        z: 5,
      });
    }
    return {
      option: {
        ...axes(tr, tr("Soil organic carbon, 1 m (Mg C ha-1)"), [
          tr("Regional line"),
          tr("Regional line, after the survey"),
          tr("{region} plots", { region: tr(region) }),
          ...(history.soil === null ? [] : [plotId]),
        ]),
        series,
      },
      table: {
        columns: [tr("Stand age"), tr("Regional line")],
        rows: ages(AGE_RANGE[0], AGE_RANGE[1]).map((a) => [a, one(soilAt(region, a))]),
      },
    };
  }, [age, history, plotId, region, survey]);

  const curveB = BIOMASS_CURVE[region];
  const lineS = SOIL_LINE[region];

  return (
    <Card id="timeline" className="scroll-mt-24 gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <Clock className="h-4 w-4 text-primary" /> {tr("Stand over time")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tr(
              "How carbon changes with stand age on the {region} coast, from the source paper's curves, with plot {plotId} where it was surveyed.",
              { region: tr(region), plotId },
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <BasisBadge basis="Estimated" /> {tr("the survey points")}{" "}
          <BasisBadge basis="Simulated" /> {tr("curves, band and every other age")}
        </div>
      </div>

      <div className="space-y-2 rounded-md border bg-muted/40 px-4 py-3">
        <label htmlFor="stand-age" className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-semibold">{tr("Stand age {age} years", { age })}</span>
          {planted !== null && (
            <span className="text-muted-foreground">
              {tr("(year")} {planted + age}
              {tr(", planted about {planted})", { planted })}
            </span>
          )}
        </label>
        <input
          id="stand-age"
          type="range"
          min={AGE_RANGE[0]}
          max={AGE_RANGE[1]}
          step={1}
          value={age}
          onChange={(e) => {
            setAge(Number(e.target.value));
          }}
          className="touch-range w-full accent-primary"
          aria-valuetext={`${String(age)} years`}
        />
        <p className="flex justify-between text-xs text-muted-foreground">
          <span>{tr("{v} years", { v: AGE_RANGE[0] })}</span>
          <span>{tr("Survey at {survey} years", { survey })}</span>
          <span>{tr("{v} years", { v: AGE_RANGE[1] })}</span>
        </p>
        <p className="text-sm">{phase}</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">
              {tr("Biomass carbon on the regional curve")}
            </dt>
            <dd>
              <span className="text-lg font-semibold tabular-nums">
                {one(biomassAt(region, age))}
              </span>{" "}
              {tr("Mg C ha-1")}{" "}
              {hasBand && (
                <span className="text-muted-foreground">
                  {" "}
                  {tr("(90% of plots {low} to {high})", { low: one(low), high: one(high) })}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">
              {tr("Soil carbon on the regional line")}
            </dt>
            <dd>
              <span className="text-lg font-semibold tabular-nums">{one(soilAt(region, age))}</span>{" "}
              {tr("Mg C ha-1")}{" "}
              <span className="text-muted-foreground">{tr("(age effect not significant)")}</span>
            </dd>
          </div>
          {age === survey && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">{tr("This subplot at its survey")}</dt>
              <dd>
                {tr("Biomass carbon")} <span className="font-semibold">{one(history.biomass)}</span>{" "}
                {tr("Mg C ha-1")}{" "}
                {history.soil !== null && (
                  <>
                    {tr(", soil carbon")} <span className="font-semibold">{one(history.soil)}</span>{" "}
                    {tr("Mg C ha-1")}
                  </>
                )}{" "}
                {tr(", from the measured stems and cores.")}
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Chart
          title={tr("Biomass carbon by stand age")}
          description={tr(
            "{region} coast curve (solid up to the survey, dashed after), the band where 90% of plots would lie, the surveyed {region2} plots as plot means and this subplot.",
            { region: tr(region), region2: tr(region) },
          )}
          source={tr("{citation}; points from the published survey files", {
            citation: GROWTH_PAPER.citation,
          })}
          option={biomassChart.option}
          table={biomassChart.table}
          filename={`biomass-by-age-${region.toLowerCase()}`}
          height={300}
        />
        <Chart
          title={tr("Soil carbon by stand age")}
          description={tr(
            "{region} coast line (solid up to the survey, dashed after), the {region2} plots with a full 1 m core as plot means and this subplot when it has one.",
            { region: tr(region), region2: tr(region) },
          )}
          source={tr("{citation}; points from the published soil files", {
            citation: GROWTH_PAPER.citation,
          })}
          option={soilChart.option}
          table={soilChart.table}
          filename={`soil-by-age-${region.toLowerCase()}`}
          height={300}
        />
      </div>

      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer">{tr("Models and limits")}</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            {tr("Biomass carbon (Table S2): {a} exp({b} x age), R² {r2}, p", {
              a: curveB.a,
              b: curveB.b,
              r2: curveB.r2,
            })}{" "}
            {tr("{p}. Soil carbon (Table S3): {a} + {b} x age, R² {r2}, p", {
              p: curveB.p,
              a: lineS.a,
              b: lineS.b,
              r2: lineS.r2,
            })}{" "}
            {tr("{p}; the paper finds no significant age effect on soil carbon.", { p: lineS.p })}
          </li>
          <li>
            {tr(
              "The curves come from plots of different ages surveyed once (a chronosequence), not from the same plot measured over time. They describe the region, not this subplot; the subplot's own measurement sits where it does on the chart.",
            )}
          </li>
          <li>
            {tr(
              "Only ages from {v} to {v2} years are drawn, the range the curves were fitted on. Nothing is projected beyond it.",
              { v: AGE_RANGE[0], v2: AGE_RANGE[1] },
            )}
          </li>
          <li>
            {tr(
              "The band is worked out here, not taken from the paper: it is the spread of the surveyed",
            )}{" "}
            {tr(
              "{region} plots around the curve, assuming that spread holds at every age. The paper gives no interval for its curves.",
              { region: tr(region) },
            )}
          </li>
          <li>
            {tr(
              "Points are plot means of the subplots, as the paper fitted them. Soil points use the estimate of the soil panel, which does not reproduce the paper's Central and West soil figures.",
            )}
          </li>
          <li>
            {tr(
              "The 3D view stays at the survey: no tree-level growth model is cited, so the stand is not redrawn at other ages. Nothing here is used for credits.",
            )}
          </li>
        </ul>
      </details>
      <p className="text-xs text-muted-foreground">
        {tr("Curves:")}{" "}
        <a href={GROWTH_PAPER.url} target="_blank" rel="noreferrer" className="underline">
          {GROWTH_PAPER.citation}
        </a>
        .
      </p>
    </Card>
  );
}
