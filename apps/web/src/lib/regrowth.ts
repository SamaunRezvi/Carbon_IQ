import { report } from "./estimates";
import { AGE_RANGE, biomassAt, regionOf } from "./growth";
import { plots } from "./plots";

export type RegrowthStatus = "loss" | "below" | "ok" | "no-curve";

export interface Regrowth {
  readonly plotCode: string;
  readonly surveyed: number;
  readonly surveyedAt: string;
  readonly years: number;
  /** Survey value scaled along the regional biomass curve to the re-measure date. */
  readonly expected: number | null;
  /** The expected value less the share the site's lower bound withholds. */
  readonly cautious: number | null;
  readonly measured: number;
  readonly status: RegrowthStatus;
}

const YEAR_MS = 365.25 * 24 * 3600 * 1000;
const clamp = (age: number): number => Math.min(AGE_RANGE[1], Math.max(AGE_RANGE[0], age));

/**
 * Compares a plot measured again with its first survey. Lower than the survey is a loss and goes
 * to a person. Lower than the curve's expectation, less the site's withheld share, is also flagged.
 * The curve is fitted on biomass carbon and is used here only to scale the stand index, so the
 * expectation is indicative. Null when the plot has no survey record.
 */
export function regrowthCheck(
  plotCode: string,
  measured: number,
  measuredOn: string,
): Regrowth | null {
  const plot = plots.features.find((f) => f.properties.id === plotCode)?.properties;
  if (plot?.surveyedAt == null) return null;
  const years = Math.max(0, (Date.parse(measuredOn) - Date.parse(plot.surveyedAt)) / YEAR_MS);
  const base = {
    plotCode,
    surveyed: plot.structureIndex,
    surveyedAt: plot.surveyedAt,
    years,
    measured,
  };
  const region = regionOf(plotCode);
  const withheld = report.sites.find((s) => s.site === plot.site)?.medianHaircut;
  const loss = measured < plot.structureIndex;
  if (region === null || plot.ageYears === null || withheld === undefined) {
    return { ...base, expected: null, cautious: null, status: loss ? "loss" : "no-curve" };
  }
  const expected =
    (plot.structureIndex * biomassAt(region, clamp(plot.ageYears + years))) /
    biomassAt(region, clamp(plot.ageYears));
  const cautious = expected * (1 - withheld);
  const status: RegrowthStatus = loss ? "loss" : measured < cautious ? "below" : "ok";
  return { ...base, expected, cautious, status };
}
