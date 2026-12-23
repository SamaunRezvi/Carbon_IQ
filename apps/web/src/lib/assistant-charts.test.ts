import type { ToolResult } from "@carbon-iq/assistant";
import { describe, expect, it } from "vitest";
import { chartsFor, type ReplyChart } from "./assistant-charts";
import { evidence } from "./assistant-evidence";
import { reply } from "./assistant-reply";
import { tx } from "./messages/workspace";

const found = (tool: string, args: Record<string, string> = {}): ToolResult => ({
  tool,
  args,
  ok: true,
  cite: tool,
  facts: [],
});

const plotWithForecast = evidence.plotForecast[0]?.id ?? "";
const plotWithStems = evidence.biomass.find((b) => b.trees > 0)?.id ?? "";
const plotWithEstimate = evidence.plots.find((p) => p.point !== null)?.id ?? "";
const oneSite = evidence.forecast[0]?.site ?? "";

const every: ReplyChart[] = [
  ...chartsFor([found("get_forecast")], evidence),
  ...chartsFor([found("get_forecast", { site: oneSite })], evidence),
  ...chartsFor([found("get_plot_forecast", { id: plotWithForecast })], evidence),
  ...chartsFor([found("get_biomass", { id: plotWithStems })], evidence),
  ...chartsFor([found("get_estimate", { id: plotWithEstimate })], evidence),
  ...chartsFor([found("get_overall")], evidence),
  ...chartsFor([found("get_storms")], evidence),
  ...chartsFor([found("get_unlock")], evidence),
];

describe("charts under assistant replies", () => {
  it("draws one chart for each kind of lookup that has figures", () => {
    expect(every).toHaveLength(8);
    for (const c of every) {
      expect(c.categories.length).toBeGreaterThan(0);
      for (const s of c.series) expect(s.data).toHaveLength(c.categories.length);
    }
  });

  it("plots the figures the site holds, not new ones", () => {
    const site = evidence.forecast[0];
    const chart = chartsFor([found("get_forecast", { site: oneSite })], evidence)[0];
    expect(chart?.series[1]?.data).toEqual(site?.credit.map((v) => Math.round(v)));
    const plot = evidence.plots.find((p) => p.id === plotWithEstimate);
    const bars = chartsFor([found("get_estimate", { id: plotWithEstimate })], evidence)[0];
    expect(bars?.series[0]?.data).toEqual([
      Math.round(plot?.point ?? 0),
      Math.round(plot?.lower ?? 0),
    ]);
  });

  it("draws nothing for a lookup that found nothing, and at most two charts", () => {
    expect(chartsFor([{ ...found("get_forecast"), ok: false }], evidence)).toEqual([]);
    expect(chartsFor([found("get_biomass", { id: "NOPE" })], evidence)).toEqual([]);
    expect(chartsFor([found("verify_ledger"), found("list_sources")], evidence)).toEqual([]);
    const many = ["get_forecast", "get_storms", "get_unlock", "get_overall"].map((t) => found(t));
    expect(chartsFor(many, evidence)).toHaveLength(2);
  });

  it("has Bangla for every word drawn, apart from site names, units and citations", () => {
    const bn = tx("bn");
    const sites = new Set([...evidence.sites, ...evidence.storms].map((s) => s.site));
    const kept = new Set(["%", "cm2 m", evidence.forecast[0]?.citation ?? ""]);
    const missing = new Set<string>();
    for (const c of every) {
      const words = [
        c.title,
        c.description,
        c.label,
        c.source,
        c.axis,
        c.unit,
        ...c.series.map((s) => s.name),
        ...c.categories.filter((x) => Number.isNaN(Number(x))),
      ];
      for (const w of words) {
        if (w === "" || sites.has(w) || kept.has(w)) continue;
        if (bn(w) === w) missing.add(w);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it("comes with the rule engine's answer to a forecast question", () => {
    const answer = reply("What is the credit forecast for Hatiya?");
    expect(answer.charts.length).toBeGreaterThan(0);
    expect(reply("How reliable is the bound at Mirsharai?").charts[0]?.target).toBe(90);
    expect(reply("Issue a credit for WT1P3SP1.").charts).toEqual([]);
  });
});
