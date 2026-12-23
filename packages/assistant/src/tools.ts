import type { Evidence, ForecastFact, PlotForecastFact, ToolResult } from "./types.js";

const whole = (v: number): string => Math.round(v).toLocaleString("en");
const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;
const fail = (tool: string, args: Record<string, string>, cite: string): ToolResult => ({
  tool,
  args,
  ok: false,
  cite,
  facts: [],
});

const series = (
  f: ForecastFact | PlotForecastFact,
  values: readonly number[],
  held = "some plots held at the curve's end",
): string =>
  values
    .map((v, i) => {
      const h = f.horizons[i] ?? 0;
      return `${h === 0 ? "now" : `in ${String(h)} years`} ${whole(v)}${f.capped[i] === true ? ` (${held})` : ""}`;
    })
    .join(", ");

function forecastFacts(f: ForecastFact): { label: string; value: string }[] {
  const last = f.horizons.length - 1;
  return [
    { label: "Site", value: f.site },
    { label: "Share withheld", value: pct(f.withheld) },
    { label: "Trees and saplings (tCO2e per hectare)", value: series(f, f.tonnes) },
    {
      label: "Prototype credit at the lower bound (tCO2e per hectare)",
      value: series(f, f.credit),
    },
    {
      label: "Credit added over the period (tCO2e per hectare)",
      value: `${whole((f.credit[last] ?? 0) - (f.credit[0] ?? 0))} in ${String(f.horizons[last] ?? 0)} years`,
    },
  ];
}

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

    get_biomass(id: string): ToolResult {
      const b = evidence.biomass.find((s) => s.id.toLowerCase() === id.toLowerCase());
      const cite = `biomass:${id.toUpperCase()}`;
      if (b === undefined || b.trees + b.saplings === 0) return fail("get_biomass", { id }, cite);
      return {
        tool: "get_biomass",
        args: { id },
        ok: true,
        cite: `biomass:${b.id}`,
        facts: [
          {
            label: "Stems measured",
            value: `${String(b.trees)} trees, ${String(b.saplings)} saplings`,
          },
          { label: "Above-ground biomass (Mg/ha)", value: b.agb.toFixed(1) },
          { label: "Root biomass (Mg/ha)", value: b.bgb.toFixed(1) },
          { label: "Biomass carbon, trees (Mg C/ha)", value: b.treeCarbon.toFixed(1) },
          { label: "Biomass carbon, saplings (Mg C/ha)", value: b.saplingCarbon.toFixed(1) },
          { label: "Biomass carbon, trees and saplings (Mg C/ha)", value: b.carbon.toFixed(1) },
          {
            label: "Range across the equations of the paper (Mg C/ha)",
            value: `${b.spread[0].toFixed(1)} to ${b.spread[1].toFixed(1)}`,
          },
          {
            label: "Basis",
            value:
              "Estimated with the equations Uddin, Abdul Aziz and Lovelock (2023) used: Mahmood et al. (2019) for Sonneratia apetala, Chave et al. (2005) for other species, Komiyama et al. (2008) for roots",
          },
        ],
      };
    },

    /** Indicative credit later on, for one site or for every site whose plots may be offered. */
    get_forecast(site?: string): ToolResult {
      const args: Record<string, string> = site === undefined ? {} : { site };
      const list =
        site === undefined
          ? evidence.forecast
          : evidence.forecast.filter((f) => f.site.toLowerCase() === site.toLowerCase());
      const cite = site === undefined ? "forecast" : `forecast:${list[0]?.site ?? site}`;
      const first = evidence.forecast[0];
      if (list.length === 0) {
        const known = evidence.sites.find(
          (s) => s.site.toLowerCase() === (site ?? "").toLowerCase(),
        );
        if (known === undefined || first === undefined) return fail("get_forecast", args, cite);
        return {
          tool: "get_forecast",
          args,
          ok: true,
          cite: `forecast:${known.site}`,
          facts: [
            { label: "Site", value: known.site },
            {
              label: "Forecast credit",
              value: `none: the lower bound held for ${pct(known.coverage)} of its plots, below the ${pct(evidence.overall.level)} target, so its plots are not offered now`,
            },
          ],
        };
      }
      const basis = list[0];
      return {
        tool: "get_forecast",
        args,
        ok: true,
        cite,
        facts: [
          ...list.flatMap(forecastFacts),
          {
            label: "Basis",
            value: `Indicative. The regional growth curve of ${basis?.citation ?? ""} applied to each plot's measured stems, then counted at the site's lower bound, the rule a unit is proposed with today. It covers ages up to ${String(basis?.maxAge ?? 0)} years. It assumes the stand is not cut or lost to a storm and the share withheld stays the same. No soil carbon. A credit for growth is never issued in advance: the plot must be measured again, checked by an auditor and issued by the registry.`,
          },
        ],
      };
    },

    /** Indicative credit later on for one plot that may be offered now. */
    get_plot_forecast(id: string): ToolResult {
      const f = evidence.plotForecast.find((p) => p.id.toLowerCase() === id.toLowerCase());
      const cite = `forecast:${f?.id ?? id.toUpperCase()}`;
      if (f === undefined) {
        const plot = evidence.plots.find((p) => p.id.toLowerCase() === id.toLowerCase());
        if (plot === undefined) return fail("get_plot_forecast", { id }, cite);
        return {
          tool: "get_plot_forecast",
          args: { id },
          ok: true,
          cite,
          facts: [
            { label: "Plot", value: plot.id },
            {
              label: "Forecast credit",
              value: `none: plot ${plot.id} at ${plot.site} is not offered now, because its site's lower bound held too rarely, it is a reference plot, or it has no measured stems`,
            },
          ],
        };
      }
      const last = f.horizons.length - 1;
      return {
        tool: "get_plot_forecast",
        args: { id },
        ok: true,
        cite,
        facts: [
          { label: "Plot", value: f.id },
          { label: "Site", value: f.site },
          { label: "Stand age (years)", value: String(f.age) },
          { label: "Share withheld", value: pct(f.withheld) },
          {
            label: "Trees and saplings (tCO2e per hectare)",
            value: series(f, f.tonnes, "held at the curve's end"),
          },
          {
            label: "Prototype credit at the lower bound (tCO2e per hectare)",
            value: series(f, f.credit, "held at the curve's end"),
          },
          {
            label: "Credit added over the period (tCO2e per hectare)",
            value: `${whole((f.credit[last] ?? 0) - (f.credit[0] ?? 0))} in ${String(f.horizons[last] ?? 0)} years`,
          },
        ],
      };
    },

    /** Storms that reached one site, or every site. */
    get_storms(site?: string): ToolResult {
      const args: Record<string, string> = site === undefined ? {} : { site };
      const list =
        site === undefined
          ? evidence.storms
          : evidence.storms.filter((s) => s.site.toLowerCase() === site.toLowerCase());
      const cite = site === undefined ? "storms" : `storms:${list[0]?.site ?? site}`;
      const first = list[0];
      if (first === undefined) return fail("get_storms", args, cite);
      return {
        tool: "get_storms",
        args,
        ok: true,
        cite,
        facts: [
          { label: "Years covered", value: `${String(first.first)} to ${String(first.last)}` },
          ...list.flatMap((s) => [
            { label: "Site", value: s.site },
            { label: "Gale-force storms that reached it", value: String(s.gale.length) },
            {
              label: "Hurricane-force storms that reached it",
              value:
                s.hurricane.length === 0
                  ? "none"
                  : `${String(s.hurricane.length)}: ${s.hurricane.map((h) => `${h.name} ${String(h.year)}`).join(", ")}`,
            },
          ]),
          {
            label: "Basis",
            value:
              "Measured: storm wind radii in the IBTrACS best-track record (Knapp et al. 2010, NOAA). Gale force is 34 knots or more, hurricane force 64 knots or more. Wind is not damage, and no buffer share is set from this.",
          },
        ],
      };
    },

    /** How many plots must be measured to open a held-back site, for one site or all of them. */
    get_unlock(site?: string): ToolResult {
      const args: Record<string, string> = site === undefined ? {} : { site };
      const list =
        site === undefined
          ? evidence.unlock
          : evidence.unlock.filter((s) => s.site.toLowerCase() === site.toLowerCase());
      const cite = site === undefined ? "unlock" : `unlock:${list[0]?.site ?? site}`;
      if (list.length === 0) {
        const known = evidence.sites.find(
          (s) => s.site.toLowerCase() === (site ?? "").toLowerCase(),
        );
        if (known === undefined) return fail("get_unlock", args, cite);
        return {
          tool: "get_unlock",
          args,
          ok: true,
          cite: `unlock:${known.site}`,
          facts: [
            { label: "Site", value: known.site },
            {
              label: "Field plan",
              value: `not needed: the lower bound held for ${pct(known.coverage)} of its plots, at or above the ${pct(evidence.overall.level)} target, so its plots may be offered now`,
            },
          ],
        };
      }
      return {
        tool: "get_unlock",
        args,
        ok: true,
        cite,
        facts: [
          ...list.flatMap((u) => [
            { label: "Site", value: u.site },
            { label: "Bound held now", value: pct(u.coverageNow) },
            u.measure === null
              ? {
                  label: "Plots to measure",
                  value: `not reached within its ${String(u.surveyed)} surveyed plots: new plots must be surveyed first`,
                }
              : {
                  label: "Plots to measure",
                  value: `${String(u.measure)}, then the bound holds for ${pct(u.coverageAfter ?? 0)}, ${String(u.opens)} plots open, share withheld goes from ${pct(u.withheldNow)} to ${pct(u.withheldAfter ?? 0)}, credit about ${whole(u.creditPerHectare ?? 0)} tCO2e per hectare`,
                },
          ]),
          {
            label: "Basis",
            value:
              "Estimated: the site's bound recalibrated on repeated stratified draws of its surveyed plots and checked on the plots not drawn. Indicative; a unit still needs the field check, approval and the registry.",
          },
        ],
      };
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
