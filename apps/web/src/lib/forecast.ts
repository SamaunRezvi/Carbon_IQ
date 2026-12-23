import { dashPlots } from "./dashboard-data";
import { AGE_RANGE, BIOMASS_CURVE, biomassAt, regionOf, type Region } from "./growth";
import { report } from "./estimates";
import { offerablePlots, prototypeTonnes } from "./prototype-credit";

/** Years ahead shown on the forecast page. */
export const HORIZONS = [0, 5, 10, 20] as const;

const clamp = (age: number): number => Math.min(AGE_RANGE[1], Math.max(AGE_RANGE[0], age));

export interface PlotForecast {
  readonly id: string;
  readonly site: string;
  readonly region: Region;
  readonly age: number;
  /** Tonnes of CO2e per hectare from the measured stems, scaled along the regional curve. */
  readonly tonnes: readonly number[];
  /** True when the curve stops (42 years) before the horizon is reached. */
  readonly capped: readonly boolean[];
}

/**
 * Scales a plot's measured tonnes by how much the paper's regional biomass curve grows
 * between its age now and its age later. Trees and saplings only, no soil. The curve is
 * fitted across plots of different ages surveyed once, so this is an indication, not a
 * measurement of this plot over time.
 */
export function forecastPlot(
  plotCode: string,
  age: number,
  tonnesNow: number,
): PlotForecast | null {
  const region = regionOf(plotCode);
  if (region === null) return null;
  const base = biomassAt(region, clamp(age));
  const tonnes = HORIZONS.map((h) => (tonnesNow * biomassAt(region, clamp(age + h))) / base);
  const capped = HORIZONS.map((h) => age + h > AGE_RANGE[1]);
  const site = dashPlots.find((p) => p.id === plotCode)?.site ?? "";
  return { id: plotCode, site, region, age, tonnes, capped };
}

export interface SiteForecast {
  readonly site: string;
  readonly region: Region;
  readonly plots: number;
  /** Mean tonnes of CO2e per hectare at each horizon. */
  readonly mean: readonly number[];
  readonly cappedAt: readonly boolean[];
  readonly r2: number;
  /** Share the site's lower bound withholds today (median haircut of its calibration). */
  readonly withheld: number;
  /**
   * Prototype credit in tCO2e per hectare at each horizon: the forecast tonnes counted at the
   * site's lower bound, the same rule a unit is proposed with today. It assumes the withheld
   * share stays as it is and the stand is not cut or lost.
   */
  readonly credit: readonly number[];
}

/** Forecast of the plots a landowner may offer now, grouped by site. */
export function siteForecasts(): SiteForecast[] {
  const bySite = new Map<string, PlotForecast[]>();
  for (const o of offerablePlots()) {
    const f = forecastPlot(o.id, o.age, prototypeTonnes(o.id) ?? o.tonnes);
    if (f === null) continue;
    bySite.set(o.site, [...(bySite.get(o.site) ?? []), f]);
  }
  const out: SiteForecast[] = [];
  for (const [site, list] of bySite) {
    const first = list[0];
    if (first === undefined) continue;
    const withheld = report.sites.find((r) => r.site === site)?.medianHaircut;
    if (withheld === undefined) continue;
    const mean = HORIZONS.map(
      (_, i) => list.reduce((s, f) => s + (f.tonnes[i] ?? 0), 0) / list.length,
    );
    out.push({
      site,
      region: first.region,
      plots: list.length,
      mean,
      cappedAt: HORIZONS.map((_, i) => list.some((f) => f.capped[i])),
      r2: BIOMASS_CURVE[first.region].r2,
      withheld,
      credit: mean.map((t) => t * (1 - withheld)),
    });
  }
  return out.sort((a, b) => a.site.localeCompare(b.site));
}

export interface PlotCredit extends PlotForecast {
  readonly withheld: number;
  /** tCO2e per hectare at the site's lower bound at each horizon. */
  readonly credit: readonly number[];
}

/** One plot that may be offered now, with its credit at the lower bound over the horizons. */
export function plotCredit(plotCode: string): PlotCredit | null {
  const offer = offerablePlots().find((o) => o.id === plotCode);
  if (offer === undefined) return null;
  const f = forecastPlot(offer.id, offer.age, prototypeTonnes(offer.id) ?? offer.tonnes);
  const withheld = report.sites.find((s) => s.site === offer.site)?.medianHaircut;
  if (f === null || withheld === undefined) return null;
  return { ...f, withheld, credit: f.tonnes.map((t) => t * (1 - withheld)) };
}

/** Plot codes that have a credit forecast, in order. */
export const forecastPlotCodes = (): string[] =>
  offerablePlots()
    .filter((o) => regionOf(o.id) !== null)
    .map((o) => o.id)
    .sort();
