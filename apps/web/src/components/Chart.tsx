"use client";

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
import { init, use, type EChartsCoreOption, type EChartsType } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef, useState } from "react";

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
]);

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
const FONT = '"Times New Roman", Times, "Noto Serif Bengali", serif';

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
  option,
  table,
  filename,
  height = 320,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<EChartsType | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    try {
      const instance = init(element, undefined, { renderer: "canvas" });
      chart.current = instance;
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

  useEffect(() => {
    chart.current?.setOption(
      {
        animation: false,
        color: PALETTE,
        textStyle: { fontFamily: FONT, fontSize: 13 },
        aria: { enabled: true, decal: { show: false } },
        ...option,
      },
      true,
    );
  }, [option, state]);

  return (
    <figure className="chart">
      <figcaption>
        <strong>{title}</strong>
        <span className="muted">{description}</span>
      </figcaption>
      <div className="chart-box" style={{ height }}>
        <div ref={host} className="chart-canvas" />
        {state === "loading" && <p className="chart-state">Loading chart</p>}
        {state === "failed" && <p className="chart-state">This chart could not be drawn.</p>}
        {state === "ready" && table.rows.length === 0 && (
          <p className="chart-state">No plots match the current filter.</p>
        )}
      </div>
      <p className="muted source-line">Source: {source}</p>
      <div className="chart-actions">
        <button
          type="button"
          onClick={() => {
            const blob = new Blob([toCsv(table)], { type: "text/csv" });
            download(URL.createObjectURL(blob), `${filename}.csv`);
          }}
        >
          Download CSV
        </button>
        <button
          type="button"
          onClick={() => {
            const url = chart.current?.getDataURL({
              type: "png",
              pixelRatio: 2,
              backgroundColor: "#ffffff",
            });
            if (url !== undefined) download(url, `${filename}.png`);
          }}
        >
          Download image
        </button>
      </div>
      <details>
        <summary>View data ({table.rows.length} rows)</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((v, j) => (
                    <td key={j} className={typeof v === "number" ? "num" : undefined}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
