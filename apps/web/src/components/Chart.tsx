"use client";

import { useTr } from "@/components/i18n/tr-provider";
import { localise } from "@/lib/messages/deep";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BarChart,
  BoxplotChart,
  HeatmapChart,
  LineChart,
  ParallelChart,
  RadarChart,
  SankeyChart,
  ScatterChart,
  TreemapChart,
} from "echarts/charts";
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  ParallelComponent,
  RadarComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components";
import { init, registerTheme, use, type EChartsCoreOption, type EChartsType } from "echarts/core";
import { CanvasRenderer, SVGRenderer } from "echarts/renderers";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

use([
  BarChart,
  BoxplotChart,
  HeatmapChart,
  LineChart,
  ParallelChart,
  RadarChart,
  SankeyChart,
  ScatterChart,
  TreemapChart,
  AriaComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  ParallelComponent,
  RadarComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
  SVGRenderer,
]);

const INK = "#1c2a23";
const AXIS = "#55655c";
const GRID = "#e2e8e4";
const axis = {
  axisLabel: { color: INK },
  nameTextStyle: { color: INK },
  axisLine: { lineStyle: { color: AXIS } },
  axisTick: { lineStyle: { color: AXIS } },
  splitLine: { lineStyle: { color: GRID } },
};
// The library's default greys are too faint for small serif text, so labels use the page ink.
registerTheme("site", {
  textStyle: { color: INK },
  legend: { textStyle: { color: INK } },
  categoryAxis: axis,
  valueAxis: axis,
  logAxis: axis,
  timeAxis: axis,
  radar: { axisName: { color: INK } },
  parallelAxis: axis,
  visualMap: { textStyle: { color: INK } },
  tooltip: { textStyle: { color: INK } },
});

/** Okabe-Ito colours, which stay distinguishable for colour-blind viewers. */
export const PALETTE: string[] = [
  "#0072b2",
  "#e69f00",
  "#009e73",
  "#cc79a7",
  "#56b4e9",
  "#d55e00",
  "#7a7a7a",
  "#332288",
];
const FONT = '"Times New Roman", Times, Tinos, "Noto Serif Bengali", serif';

export interface DataTable {
  readonly columns: readonly string[];
  readonly rows: readonly (string | number)[][];
}

interface Props {
  readonly title: string;
  readonly description: string;
  readonly source: string;
  readonly option: EChartsCoreOption;
  readonly table: DataTable;
  readonly filename: string;
  readonly height?: number;
  /** Shown over the chart when its table has no rows. */
  readonly empty?: string;
  /** Called with the mark clicked, to filter, pick a plot or drill down. */
  readonly onPick?: ((picked: Picked) => void) | undefined;
  /** Extra controls shown beside the downloads, for example to step back out of a drill-down. */
  readonly actions?: ReactNode;
}

/** The mark a reader clicked: its category or item name, data, series and place in a tree. */
export interface Picked {
  readonly name: string;
  readonly data: unknown;
  readonly seriesName: string;
  readonly dataIndex: number;
  /** For a treemap, the names from the top level down to the block clicked. */
  readonly path: readonly string[];
}

function download(href: string, name: string): void {
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  link.click();
}

function toCsv(table: DataTable): string {
  const cell = (v: string | number): string => `"${String(v).replaceAll('"', '""')}"`;
  return [table.columns, ...table.rows].map((row) => row.map(cell).join(",")).join("\n");
}

export function Chart({
  title,
  description,
  source,
  option: optionIn,
  table: tableIn,
  filename,
  height = 320,
  empty = "No plots match the current filter.",
  onPick,
  actions,
}: Props) {
  const tr = useTr();
  const option = useMemo(() => localise(optionIn, tr), [optionIn, tr]);
  const table = useMemo(() => localise(tableIn, tr), [tableIn, tr]);
  const host = useRef<HTMLDivElement>(null);
  // Kept in a ref so a new handler on each render does not rebuild the chart.
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);
  const chart = useRef<EChartsType | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    try {
      // SVG keeps text and lines sharp at any screen density or zoom.
      const instance = init(element, "site", { renderer: "svg" });
      chart.current = instance;
      instance.on(
        "click",
        (params: {
          name?: string;
          data?: unknown;
          seriesName?: string;
          dataIndex?: number;
          treePathInfo?: { name: string }[];
        }) => {
          pick.current?.({
            name: params.name ?? "",
            data: params.data,
            seriesName: params.seriesName ?? "",
            dataIndex: params.dataIndex ?? -1,
            path: (params.treePathInfo ?? []).map((n) => n.name).filter((n) => n !== ""),
          });
        },
      );
      const resize = new ResizeObserver(() => {
        instance.resize();
      });
      resize.observe(element);
      setState("ready");
      return () => {
        resize.disconnect();
        instance.dispose();
        chart.current = null;
      };
    } catch {
      setState("failed");
    }
  }, []);

  const full = useMemo(
    (): EChartsCoreOption => ({
      animation: false,
      color: PALETTE,
      textStyle: { fontFamily: FONT, fontSize: 17, color: INK },
      // Screen readers hear the chart's own title and summary, in the page language.
      aria: {
        enabled: true,
        label: { description: `${title}. ${description}` },
        decal: { show: false },
      },
      ...option,
    }),
    [option, title, description],
  );

  useEffect(() => {
    chart.current?.setOption(full, true);
  }, [full, state]);

  /** Draws the chart once more off screen as a bitmap at three times its size for the download. */
  const png = (): string | undefined => {
    const element = host.current;
    if (element === null) return undefined;
    const box = document.createElement("div");
    box.style.cssText = `position:fixed;left:-10000px;top:0;width:${String(element.clientWidth)}px;height:${String(element.clientHeight)}px`;
    document.body.append(box);
    const still = init(box, "site", { renderer: "canvas" });
    try {
      still.setOption(full, true);
      return still.getDataURL({ type: "png", pixelRatio: 3, backgroundColor: "#ffffff" });
    } finally {
      still.dispose();
      box.remove();
    }
  };

  return (
    <Card className="gap-3 p-5">
      <figure className="m-0 min-w-0 space-y-3">
        <figcaption className="grid gap-0.5">
          <strong className="text-base">{title}</strong>
          <span className="text-sm text-muted-foreground">{description}</span>
        </figcaption>
        <div className="chart-box relative rounded-lg border bg-white" style={{ height }}>
          <div ref={host} className="h-full w-full" />
          {state === "loading" && (
            <p className="absolute inset-0 grid place-items-center text-muted-foreground">
              {tr("Loading chart")}
            </p>
          )}
          {state === "failed" && (
            <p className="absolute inset-0 grid place-items-center text-muted-foreground">
              {tr("This chart could not be drawn.")}
            </p>
          )}
          {state === "ready" && table.rows.length === 0 && (
            <p className="absolute inset-0 grid place-items-center text-muted-foreground">
              {tr(empty)}
            </p>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {tr("Source:")} {tr(source)}
          {onPick === undefined ? null : `. ${tr("Click a mark to filter, pick or open it.")}`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const blob = new Blob([toCsv(table)], { type: "text/csv" });
              download(URL.createObjectURL(blob), `${filename}.csv`);
            }}
          >
            {tr("Download CSV")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const url = png();
              if (url !== undefined) download(url, `${filename}.png`);
            }}
          >
            {tr("Download image")}
          </Button>
          {actions}
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">
            {tr("View data ({count} rows)", { count: table.rows.length })}
          </summary>
          <div className="mt-2 max-h-64 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {table.columns.map((c) => (
                    <TableHead key={c}>{c}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.map((row, i) => (
                  <TableRow key={i}>
                    {row.map((v, j) => (
                      <TableCell
                        key={j}
                        className={typeof v === "number" ? "text-right" : undefined}
                      >
                        {v}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </details>
      </figure>
    </Card>
  );
}
