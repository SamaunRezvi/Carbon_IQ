import type { Evidence, ToolResult } from "./types.js";

const whole = (v: number): string => Math.round(v).toLocaleString("en");
const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;
const fail = (tool: string, args: Record<string, string>, cite: string): ToolResult => ({
  tool,
  args,
  ok: false,
  cite,
  facts: [],
});

/** Carbon to carbon dioxide: molar masses 44 and 12. */
export const CO2_PER_C = 44 / 12;

/** The tools are read-only: none of them can write, and none can reach the network. */
export function makeTools(evidence: Evidence) {
  return {
    get_plot(id: string): ToolResult {
      const plot = evidence.plots.find((p) => p.id.toLowerCase() === id.toLowerCase());
      const cite = `plot:${id.toUpperCase()}`;
      if (plot === undefined) return fail("get_plot", { id }, cite);
      const facts = [
        { label: "Site", value: plot.site },
        { label: "Stand", value: plot.stand },
        { label: "Structure index (cm2 m)", value: whole(plot.structureIndex) },
      ];
      if (plot.position !== null) facts.push({ label: "Tidal position", value: plot.position });
      if (plot.ageYears !== null)
        facts.push({ label: "Stand age (years)", value: String(plot.ageYears) });
      if (plot.surveyedAt !== null) facts.push({ label: "Surveyed", value: plot.surveyedAt });
      return { tool: "get_plot", args: { id }, ok: true, cite: `plot:${plot.id}`, facts };
    },

    get_estimate(id: string): ToolResult {
      const plot = evidence.plots.find((p) => p.id.toLowerCase() === id.toLowerCase());
      const cite = `estimate:${id.toUpperCase()}`;
      if (plot?.point == null || plot.lower == null || plot.haircut == null) {
        return fail("get_estimate", { id }, cite);
      }
      return {
        tool: "get_estimate",
        args: { id },
        ok: true,
        cite: `estimate:${plot.id}`,
        facts: [
          { label: "Point estimate (cm2 m)", value: whole(plot.point) },
          { label: "Lower bound (cm2 m)", value: whole(plot.lower) },
          { label: "Share withheld", value: pct(plot.haircut) },
        ],
      };
    },

    get_calibration(site: string): ToolResult {
      const found = evidence.sites.find((s) => s.site.toLowerCase() === site.toLowerCase());
      if (found === undefined) return fail("get_calibration", { site }, `site:${site}`);
      return {
        tool: "get_calibration",
        args: { site },
        ok: true,
        cite: `site:${found.site}`,
        facts: [
          { label: "Plots", value: String(found.plots) },
          { label: "Bound held", value: pct(found.coverage) },
          { label: "Median share withheld", value: pct(found.medianHaircut) },
          { label: "Target", value: pct(evidence.overall.level) },
        ],
      };
    },

    get_overall(): ToolResult {
      const o = evidence.overall;
      return {
        tool: "get_overall",
        args: {},
        ok: true,
        cite: "overall",
        facts: [
          { label: "Plots modelled", value: String(o.plots) },
          { label: "Sites", value: String(o.sites) },
          { label: "Bound held", value: pct(o.coverage) },
          { label: "Target", value: pct(o.level) },
          { label: "Median share withheld", value: pct(o.medianHaircut) },
        ],
      };
    },

    get_soil(id: string): ToolResult {
      const soil = evidence.soil.find((s) => s.id.toLowerCase() === id.toLowerCase());
      const cite = `soil:${id.toUpperCase()}`;
      if (soil === undefined || soil.estimated === 0) return fail("get_soil", { id }, cite);
      const facts = [{ label: "Soil layers kept", value: `${String(soil.layers)} of 5` }];
      if (soil.total !== null) {
        facts.push({
          label: "Soil organic carbon, top 1 m (Mg C/ha)",
          value: soil.total.toFixed(1),
        });
      } else {
        facts.push(
          {
            label: "Soil organic carbon in layers with an estimate (Mg C/ha)",
            value: soil.kept.toFixed(1),
          },
          { label: "Depth those layers cover (cm)", value: String(soil.keptDepth) },
          { label: "Top 1 m", value: "not given, a layer has no estimate" },
        );
      }
      facts.push(
        { label: "Layers beyond the fitted range", value: String(soil.beyondFit) },
        { label: "Layers counted as zero", value: String(soil.floored) },
        {
          label: "Basis",
          value:
            "Estimated from the published loss on ignition with equation 1 of Uddin, Abdul Aziz and Lovelock (2023)",
        },
      );
      return { tool: "get_soil", args: { id }, ok: true, cite: `soil:${soil.id}`, facts };
    },

    verify_ledger(): ToolResult {
      const ledger = evidence.ledger();
      return {
        tool: "verify_ledger",
        args: {},
        ok: true,
        cite: "ledger",
        facts: [
          { label: "Entries checked", value: String(ledger.entries) },
          { label: "Chain intact", value: ledger.valid ? "yes" : "no" },
        ],
      };
    },

    list_sources(): ToolResult {
      return {
        tool: "list_sources",
        args: {},
        ok: true,
        cite: "sources",
        facts: evidence.sources.flatMap((s) => [
          { label: "Title", value: s.title },
          { label: "Attribution", value: s.attribution },
          { label: "Licence", value: s.licence },
          { label: "Link", value: s.url },
          { label: "Retrieved", value: s.retrievedAt },
        ]),
      };
    },

    convert_units(value: number, from: "C" | "CO2"): ToolResult {
      const to = from === "C" ? "CO2" : "C";
      const result = from === "C" ? value * CO2_PER_C : value / CO2_PER_C;
      return {
        tool: "convert_units",
        args: { value: String(value), from, to },
        ok: true,
        cite: "convert:C-CO2",
        facts: [
          { label: `Mass of ${from}`, value: String(value) },
          { label: "Factor", value: CO2_PER_C.toFixed(3) },
          { label: `Mass of ${to}`, value: result.toFixed(2) },
        ],
      };
    },
  };
}

export type Tools = ReturnType<typeof makeTools>;
