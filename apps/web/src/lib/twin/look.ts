/**
 * How the drawn surroundings of a site look, where its maps say too little: what covers the mud
 * between the trees, how far apart the stand grows, the colour of the water. A site with no look
 * of its own gets the default, which is how every site was drawn before looks were added.
 * Everything a look sets is drawn, after descriptions of the place; none of it was measured.
 */
export interface Look {
  /** Grass and algae on the mud between the trees, 0 for none to 1 for a closed cover. */
  readonly turf: number;
  /** Colour of that cover in sunlight, sRGB. */
  readonly turfColour: string;
  /** Shallow pools the tide leaves on the flats, 0 for none to 1 for many. */
  readonly pools: number;
  /** Colour of the silt in the water, sRGB. */
  readonly waterColour: string;
  /** Least distance between stems in the stand around the plot, in metres. */
  readonly standSpacing: number;
  /** Share of the default count of young trees and bushes under the stand. */
  readonly understorey: number;
  /** Tint of the crowns in the stand around the plot, sRGB. */
  readonly crown: string;
  /** Share of the default count of grass tufts. */
  readonly tufts: number;
  /** Nipa palms (golpata) on creek and river banks. */
  readonly nipa: boolean;
  /** Leaf colour the measured trees lean towards, sRGB, and how far, 0 to 1. */
  readonly leafTint: string;
  readonly leafTintShare: number;
  /** Join a plot that the map shows in open water to the nearest land by a strip of mud. */
  readonly joinLand: boolean;
  /**
   * Level of the mapped mangrove round the plot, in metres above the water line, or null to use
   * the level the map class gives everywhere.
   */
  readonly standLevel: number | null;
  /** What the page says this look draws, or null for the default. */
  readonly note: string | null;
}

const DEFAULT: Look = {
  turf: 0,
  turfColour: "#7a8f4c",
  pools: 0,
  waterColour: "#3a3626",
  standSpacing: 3.3,
  understorey: 1,
  crown: "#c9d6b4",
  tufts: 1,
  nipa: false,
  leafTint: "#ffffff",
  leafTintShare: 0,
  joinLand: false,
  standLevel: null,
  note: null,
};

/**
 * Barguna coast (Tengragiri, also called Fatrar Ban, and the planted chars east of it): keora
 * planted at wide spacing on flats that the tide covers, uri grass (Porteresia coarctata) and
 * algae greening the mud between the stems, pools left by the ebb, nipa palms along the creeks,
 * and grey-brown silty water.
 */
const BARGUNA: Look = {
  turf: 0.85,
  turfColour: "#86a24c",
  pools: 1,
  waterColour: "#867e6b",
  standSpacing: 6.5,
  understorey: 0.2,
  crown: "#d6e4a6",
  tufts: 3,
  nipa: true,
  // Keora leaves are a pale, yellowish green.
  leafTint: "#a8c868",
  leafTintShare: 0.35,
  // The Tengragiri shore is eroding, so some plots surveyed in 2020 lie in water on the 2021 map.
  joinLand: true,
  standLevel: 0.45,
  note: "Around this plot the flats are drawn as the Barguna coast is described: keora planted at wide spacing, uri grass and algae on the mud between the stems, pools left by the ebb, nipa palms on the creek banks and grey-brown silty water. Where the 2021 map shows the plot in open water, a strip of mud joins it to the nearest forest. The tidal position sets how high and wet the flats are.",
};

/**
 * Across a transect from the sea inland the flats rise and dry out. Seaside stands are flooded by
 * every tide: low, wet mud with little grass and many pools, and the youngest planting, still
 * close-spaced. Landward stands are flooded only by the highest tides: higher ground under a
 * closed grass cover, few pools, and the oldest planting, thinned out, with more undergrowth.
 */
const BARGUNA_BY_POSITION: Readonly<Record<string, Partial<Look>>> = {
  Seaside: {
    turf: 0.4,
    pools: 1.06,
    tufts: 1,
    standSpacing: 5.2,
    understorey: 0.1,
    standLevel: 0.24,
  },
  Middle: {},
  Landward: {
    turf: 1,
    pools: 0.92,
    tufts: 4,
    standSpacing: 7.5,
    understorey: 0.45,
    standLevel: 0.8,
  },
};

const LOOKS: Readonly<Record<string, Look>> = {
  "Borguna East": BARGUNA,
  "Borguna West": BARGUNA,
};

const BY_POSITION: Readonly<Record<string, Readonly<Record<string, Partial<Look>>>>> = {
  "Borguna East": BARGUNA_BY_POSITION,
  "Borguna West": BARGUNA_BY_POSITION,
};

/** The look of a site, and of a plot at the given tidal position there when one is recorded. */
export function lookOf(site: string, position: string | null = null): Look {
  const look = LOOKS[site] ?? DEFAULT;
  const shift = position === null ? undefined : BY_POSITION[site]?.[position];
  return shift === undefined ? look : { ...look, ...shift };
}
