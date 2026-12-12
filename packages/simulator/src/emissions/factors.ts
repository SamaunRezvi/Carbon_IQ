/**
 * Every factor the emission simulator uses, with where it was read. Nothing here is estimated
 * by the platform: each value and range is copied from the publication named in its source.
 */

export type SourceId =
  | "ipcc2006-energy-ch1"
  | "ipcc2006-energy-ch2"
  | "ipcc2019-cropland"
  | "ipcc2013-wetlands"
  | "ar5-wg1-ch8"
  | "ccac2019-brick"
  | "worldbank2011-brick";

export interface Source {
  readonly title: string;
  readonly url: string;
}

export const SOURCES: Record<SourceId, Source> = {
  "ipcc2006-energy-ch1": {
    title:
      "2006 IPCC Guidelines for National Greenhouse Gas Inventories, Volume 2 Energy, Chapter 1 Introduction",
    url: "https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_1_Ch1_Introduction.pdf",
  },
  "ipcc2006-energy-ch2": {
    title:
      "2006 IPCC Guidelines for National Greenhouse Gas Inventories, Volume 2 Energy, Chapter 2 Stationary Combustion",
    url: "https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_2_Ch2_Stationary_Combustion.pdf",
  },
  "ipcc2019-cropland": {
    title:
      "2019 Refinement to the 2006 IPCC Guidelines, Volume 4 Agriculture, Forestry and Other Land Use, Chapter 5 Cropland",
    url: "https://www.ipcc-nggip.iges.or.jp/public/2019rf/pdf/4_Volume4/19R_V4_Ch05_Cropland.pdf",
  },
  "ipcc2013-wetlands": {
    title: "2013 Supplement to the 2006 IPCC Guidelines: Wetlands, Chapter 4 Coastal Wetlands",
    url: "https://www.ipcc-nggip.iges.or.jp/public/wetlands/pdf/Wetlands_separate_files/WS_Chp4_Coastal_Wetlands.pdf",
  },
  "ar5-wg1-ch8": {
    title:
      "IPCC Fifth Assessment Report, Working Group I, Chapter 8 Anthropogenic and Natural Radiative Forcing (2013)",
    url: "https://www.ipcc.ch/site/assets/uploads/2018/02/WG1AR5_Chapter08_FINAL.pdf",
  },
  "ccac2019-brick": {
    title:
      "Bangladesh Brick Sector Roadmap 2019-2030, Frankfurt School - UNEP Collaborating Centre for the Climate and Clean Air Coalition (2019)",
    url: "https://www.ccacoalition.org/sites/default/files/resources/2019_Report_Bangladesh%20Brick%20Sector%20Roadmap.pdf",
  },
  "worldbank2011-brick": {
    title:
      "World Bank (2011) Introducing Energy-efficient Clean Technologies in the Brick Sector of Bangladesh, Report No. 60155-BD",
    url: "https://documents1.worldbank.org/curated/en/770271468212375012/pdf/601550ESW0P1110e00201100Color0FINAL.pdf",
  },
};

/**
 * How a factor's uncertainty is described.
 * - ci95: the publication gives a 95% confidence interval. Sampled from a lognormal fitted to
 *   its limits, the method the 2006 IPCC Guidelines use for their own ranges (Volume 2,
 *   Chapter 1, section 1.5.3).
 * - sources: published sources disagree and give no interval. Sampled evenly between the lowest
 *   and highest published value.
 * - none: one source, no range published. Held fixed, and shown as such.
 */
export type Spread =
  | { readonly kind: "ci95"; readonly lower: number; readonly upper: number }
  | { readonly kind: "sources"; readonly lower: number; readonly upper: number }
  | { readonly kind: "none" };

export interface Factor {
  readonly label: string;
  readonly value: number;
  readonly unit: string;
  readonly spread: Spread;
  readonly source: SourceId;
  /** Table or passage in the source. */
  readonly where: string;
  /** True for an international default, false for a Bangladesh figure. */
  readonly isDefault: boolean;
}

const ci = (lower: number, upper: number): Spread => ({ kind: "ci95", lower, upper });

/** 100-year global warming potentials. Not sampled: they are an accounting convention. */
export const GWP = {
  CH4: {
    label: "Global warming potential of methane, 100 years",
    value: 28,
    unit: "t CO2e per t CH4",
    spread: { kind: "none" },
    source: "ar5-wg1-ch8",
    where:
      "Table 8.A.1, non-fossil methane. UNFCCC reporting uses these AR5 values and leaves out the fossil methane value.",
    isDefault: true,
  },
  N2O: {
    label: "Global warming potential of nitrous oxide, 100 years",
    value: 265,
    unit: "t CO2e per t N2O",
    spread: { kind: "none" },
    source: "ar5-wg1-ch8",
    where: "Table 8.A.1",
    isDefault: true,
  },
} as const satisfies Record<string, Factor>;

export type Fuel = "natural-gas" | "diesel" | "furnace-oil" | "coal";

export const FUEL_LABEL: Record<Fuel, string> = {
  "natural-gas": "Natural gas",
  diesel: "Diesel (gas/diesel oil)",
  "furnace-oil": "Furnace oil (residual fuel oil)",
  coal: "Coal (other bituminous)",
};

const IPCC_NAME: Record<Fuel, string> = {
  "natural-gas": "Natural Gas",
  diesel: "Gas/Diesel Oil",
  "furnace-oil": "Residual Fuel Oil",
  coal: "Other Bituminous Coal",
};

/** Default CO2 factor per fuel, kg per TJ on a net calorific basis. */
const CO2_PER_TJ: Record<Fuel, readonly [number, number, number]> = {
  "natural-gas": [56_100, 54_300, 58_300],
  diesel: [74_100, 72_600, 74_800],
  "furnace-oil": [77_400, 75_500, 78_800],
  coal: [94_600, 89_500, 99_700],
};

/** Methane and nitrous oxide per fuel in manufacturing industries, kg per TJ. */
const CH4_PER_TJ: Record<Fuel, readonly [number, number, number]> = {
  "natural-gas": [1, 0.3, 3],
  diesel: [3, 1, 10],
  "furnace-oil": [3, 1, 10],
  coal: [10, 3, 30],
};

const N2O_PER_TJ: Record<Fuel, readonly [number, number, number]> = {
  "natural-gas": [0.1, 0.03, 0.3],
  diesel: [0.6, 0.2, 2],
  "furnace-oil": [0.6, 0.2, 2],
  coal: [1.5, 0.5, 5],
};

/** Net calorific value, TJ per Gg (GJ per tonne). */
const NCV: Record<Fuel, readonly [number, number, number]> = {
  "natural-gas": [48.0, 46.5, 50.4],
  diesel: [43.0, 41.4, 43.3],
  "furnace-oil": [40.4, 39.8, 41.7],
  coal: [25.8, 19.9, 30.5],
};

export function combustionFactors(fuel: Fuel): {
  readonly co2: Factor;
  readonly ch4: Factor;
  readonly n2o: Factor;
  readonly ncv: Factor;
} {
  const name = IPCC_NAME[fuel];
  const make = (
    label: string,
    [value, lower, upper]: readonly [number, number, number],
    unit: string,
    source: SourceId,
    where: string,
  ): Factor => ({ label, value, unit, spread: ci(lower, upper), source, where, isDefault: true });
  return {
    co2: make(
      `CO2 from burning ${FUEL_LABEL[fuel].toLowerCase()}`,
      CO2_PER_TJ[fuel],
      "kg CO2 per TJ",
      "ipcc2006-energy-ch1",
      `Table 1.4, ${name}`,
    ),
    ch4: make(
      `Methane from burning ${FUEL_LABEL[fuel].toLowerCase()} in industry`,
      CH4_PER_TJ[fuel],
      "kg CH4 per TJ",
      "ipcc2006-energy-ch2",
      `Table 2.3, ${name}`,
    ),
    n2o: make(
      `Nitrous oxide from burning ${FUEL_LABEL[fuel].toLowerCase()} in industry`,
      N2O_PER_TJ[fuel],
      "kg N2O per TJ",
      "ipcc2006-energy-ch2",
      `Table 2.3, ${name}`,
    ),
    ncv: make(
      `Net calorific value of ${FUEL_LABEL[fuel].toLowerCase()}`,
      NCV[fuel],
      "GJ per tonne",
      "ipcc2006-energy-ch1",
      `Table 1.2, ${name}`,
    ),
  };
}

/**
 * The IPCC default range for fuel statistics when nothing better is known: plus or minus 5%
 * as a 95% interval (Volume 2, Chapter 1, section 1.5.2).
 */
export const FUEL_DATA: Factor = {
  label: "Fuel use as recorded",
  value: 1,
  unit: "share of the recorded amount",
  spread: ci(0.95, 1.05),
  source: "ipcc2006-energy-ch1",
  where: "Section 1.5.2, default uncertainty of fossil fuel combustion data",
  isDefault: true,
};

export type Kiln = "fck" | "zigzag" | "hhk" | "tunnel";

export const KILN_LABEL: Record<Kiln, string> = {
  fck: "Fixed chimney kiln",
  zigzag: "Zig-zag kiln",
  hhk: "Hybrid Hoffman kiln",
  tunnel: "Tunnel kiln",
};

/** Coal burned per 100,000 bricks. The roadmap is the one source that gives all four kilns. */
export const KILN_COAL: Record<Kiln, Factor> = {
  fck: {
    label: "Coal per 100,000 bricks, fixed chimney kiln",
    value: 24,
    unit: "t coal per 100,000 bricks",
    spread: { kind: "sources", lower: 22, upper: 24 },
    source: "ccac2019-brick",
    where:
      "Footnotes 9 and 17 give 24 t. The World Bank report (Table 5.5) gives 22 t from a 2007 survey.",
    isDefault: false,
  },
  zigzag: {
    label: "Coal per 100,000 bricks, zig-zag kiln",
    value: 21,
    unit: "t coal per 100,000 bricks",
    spread: { kind: "none" },
    source: "ccac2019-brick",
    where: "Footnotes 9 and 17",
    isDefault: false,
  },
  hhk: {
    label: "Coal per 100,000 bricks, hybrid Hoffman kiln",
    value: 15,
    unit: "t coal per 100,000 bricks",
    spread: { kind: "sources", lower: 13, upper: 15 },
    source: "ccac2019-brick",
    where: "Footnotes 9 and 17 give 15 t. The World Bank report (Table 5.5) gives 13 t.",
    isDefault: false,
  },
  tunnel: {
    label: "Coal per 100,000 bricks, tunnel kiln",
    value: 12,
    unit: "t coal per 100,000 bricks",
    spread: { kind: "none" },
    source: "ccac2019-brick",
    where: "Footnotes 9 and 17",
    isDefault: false,
  },
};

/** Typical bricks fired per kiln in a year, used as the starting input for each kiln type. */
export const KILN_BRICKS: Record<Kiln, number> = {
  fck: 4_000_000,
  zigzag: 4_000_000,
  hhk: 15_000_000,
  tunnel: 30_000_000,
};
export const KILN_BRICKS_WHERE =
  "Bangladesh Brick Sector Roadmap 2019-2030, footnote 6, from 2018 Department of Environment data";

export type WaterRegime =
  | "continuous"
  | "single-drainage"
  | "multiple-drainage"
  | "rainfed"
  | "drought-prone"
  | "deep-water";

export const WATER_LABEL: Record<WaterRegime, string> = {
  continuous: "Irrigated, continuously flooded",
  "single-drainage": "Irrigated, one drainage period",
  "multiple-drainage": "Irrigated, several drainage periods (alternate wetting and drying)",
  rainfed: "Rainfed, regular",
  "drought-prone": "Rainfed, drought prone",
  "deep-water": "Deep water",
};

const sf = (label: string, value: number, lower: number, upper: number, where: string): Factor => ({
  label,
  value,
  unit: "multiplier",
  spread: ci(lower, upper),
  source: "ipcc2019-cropland",
  where,
  isDefault: true,
});

/** Methane per hectare per day from a continuously flooded field with no organic amendment. */
export const RICE_BASELINE: Factor = {
  label: "Baseline methane from a flooded rice field, South Asia",
  value: 0.85,
  unit: "kg CH4 per ha per day",
  spread: ci(0.58, 1.26),
  source: "ipcc2019-cropland",
  where: "Table 5.11, South Asia",
  isDefault: true,
};

export const RICE_DAYS = {
  value: 112,
  lower: 90,
  upper: 140,
  where: "Table 5.11A, South Asia default cultivation period",
};

export const WATER_FACTOR: Record<WaterRegime, Factor> = {
  continuous: sf(WATER_LABEL.continuous, 1.0, 0.73, 1.27, "Table 5.12, disaggregated case"),
  "single-drainage": sf(
    WATER_LABEL["single-drainage"],
    0.71,
    0.53,
    0.94,
    "Table 5.12, disaggregated case",
  ),
  "multiple-drainage": sf(
    WATER_LABEL["multiple-drainage"],
    0.55,
    0.41,
    0.72,
    "Table 5.12, disaggregated case",
  ),
  rainfed: sf(WATER_LABEL.rainfed, 0.54, 0.39, 0.74, "Table 5.12, disaggregated case"),
  "drought-prone": sf(
    WATER_LABEL["drought-prone"],
    0.16,
    0.11,
    0.24,
    "Table 5.12, disaggregated case",
  ),
  "deep-water": sf(WATER_LABEL["deep-water"], 0.06, 0.03, 0.12, "Table 5.12, disaggregated case"),
};

export type PreSeason = "dry-short" | "dry-long" | "flooded" | "dry-year";

export const PRE_SEASON_LABEL: Record<PreSeason, string> = {
  "dry-short": "Not flooded for under 180 days before planting",
  "dry-long": "Not flooded for over 180 days before planting",
  flooded: "Flooded for over 30 days before planting",
  "dry-year": "Not flooded for over 365 days before planting",
};

export const PRE_SEASON_FACTOR: Record<PreSeason, Factor> = {
  "dry-short": sf(PRE_SEASON_LABEL["dry-short"], 1.0, 0.88, 1.12, "Table 5.13, disaggregated case"),
  "dry-long": sf(PRE_SEASON_LABEL["dry-long"], 0.89, 0.8, 0.99, "Table 5.13, disaggregated case"),
  flooded: sf(PRE_SEASON_LABEL.flooded, 2.41, 2.13, 2.73, "Table 5.13, disaggregated case"),
  "dry-year": sf(PRE_SEASON_LABEL["dry-year"], 0.59, 0.41, 0.84, "Table 5.13, disaggregated case"),
};

export type Amendment =
  "straw-short" | "straw-long" | "compost" | "farmyard-manure" | "green-manure";

export const AMENDMENT_LABEL: Record<Amendment, string> = {
  "straw-short": "Straw worked in under 30 days before planting (dry weight)",
  "straw-long": "Straw worked in over 30 days before planting (dry weight)",
  compost: "Compost (fresh weight)",
  "farmyard-manure": "Farmyard manure (fresh weight)",
  "green-manure": "Green manure (fresh weight)",
};

export const AMENDMENT_FACTOR: Record<Amendment, Factor> = {
  "straw-short": sf(AMENDMENT_LABEL["straw-short"], 1.0, 0.85, 1.17, "Table 5.14"),
  "straw-long": sf(AMENDMENT_LABEL["straw-long"], 0.19, 0.11, 0.28, "Table 5.14"),
  compost: sf(AMENDMENT_LABEL.compost, 0.17, 0.09, 0.29, "Table 5.14"),
  "farmyard-manure": sf(AMENDMENT_LABEL["farmyard-manure"], 0.21, 0.15, 0.28, "Table 5.14"),
  "green-manure": sf(AMENDMENT_LABEL["green-manure"], 0.45, 0.36, 0.57, "Table 5.14"),
};

/** Exponent in the scaling factor for organic amendments (Equation 5.3). */
export const AMENDMENT_EXPONENT = 0.59;

export type Domain = "tropical-wet" | "tropical-dry" | "subtropical";

export const DOMAIN_LABEL: Record<Domain, string> = {
  "tropical-wet": "Tropical wet",
  "tropical-dry": "Tropical dry",
  subtropical: "Subtropical",
};

const wet = (
  label: string,
  value: number,
  lower: number,
  upper: number,
  unit: string,
  where: string,
): Factor => ({
  label,
  value,
  unit,
  spread: ci(lower, upper),
  source: "ipcc2013-wetlands",
  where,
  isDefault: true,
});

export const MANGROVE_GROWTH: Record<Domain, Factor> = {
  "tropical-wet": wet(
    "Above-ground growth, tropical wet",
    9.9,
    9.4,
    10.4,
    "t dry matter per ha per year",
    "Table 4.4",
  ),
  "tropical-dry": wet(
    "Above-ground growth, tropical dry",
    3.3,
    3.1,
    3.5,
    "t dry matter per ha per year",
    "Table 4.4",
  ),
  subtropical: wet(
    "Above-ground growth, subtropical",
    18.1,
    17.1,
    19.1,
    "t dry matter per ha per year",
    "Table 4.4",
  ),
};

export const MANGROVE_ROOT_RATIO: Record<Domain, Factor> = {
  "tropical-wet": wet(
    "Root to shoot ratio, tropical wet",
    0.49,
    0.47,
    0.51,
    "t root per t shoot",
    "Table 4.5",
  ),
  "tropical-dry": wet(
    "Root to shoot ratio, tropical dry",
    0.29,
    0.28,
    0.3,
    "t root per t shoot",
    "Table 4.5",
  ),
  subtropical: wet(
    "Root to shoot ratio, subtropical",
    0.96,
    0.91,
    1.0,
    "t root per t shoot",
    "Table 4.5",
  ),
};

export const MANGROVE_CARBON: Factor = wet(
  "Carbon fraction of mangrove biomass",
  0.451,
  0.429,
  0.471,
  "t C per t dry matter",
  "Table 4.2, leaves and wood",
);

/** Soil carbon gained where mangrove is planted or regrows, at the start of reestablishment. */
export const MANGROVE_SOIL: Factor = wet(
  "Soil carbon gained in replanted mangrove",
  1.62,
  1.3,
  2.0,
  "t C per ha per year",
  "Table 4.12",
);

/** Mass ratio of CO2 to carbon. */
export const CO2_PER_C = 44 / 12;
