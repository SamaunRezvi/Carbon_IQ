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
  note: "Around this plot the flats are drawn as the Barguna coast is described: keora planted at wide spacing, uri grass and algae on the mud between the stems, pools left by the ebb, nipa palms on the creek banks and grey-brown silty water. Where the 2021 map shows the plot in open water, a strip of mud joins it to the nearest forest.",
};

const LOOKS: Readonly<Record<string, Look>> = {
  "Borguna East": BARGUNA,
  "Borguna West": BARGUNA,
};

export function lookOf(site: string): Look {
  return LOOKS[site] ?? DEFAULT;
}
