/**
 * How the drawn surroundings of a site look, where its maps say too little: what covers the mud
 * between the trees, how far apart the stand grows, the colour of the water and what lives on
 * the flats. Every surveyed site has a look of its own, taken from descriptions of the place, so
 * no two sites look alike. A plot with no map or an unknown site gets the default. Everything a
 * look sets is drawn; none of it was measured.
 */

/** Hills seen on the horizon, which lie beyond the site's map. */
export interface Hills {
  /** Bearing of the middle of the range, degrees clockwise from north. */
  readonly bearing: number;
  /** How wide the range spreads along the horizon, in degrees. */
  readonly spread: number;
  /** Distance to the range and its highest tops, in metres. */
  readonly distance: number;
  readonly height: number;
}

export interface Look {
  /** Grass and algae on the mud between the trees, 0 for none to 1 for a closed cover. */
  readonly turf: number;
  /** Colour of that cover in sunlight, sRGB. */
  readonly turfColour: string;
  /** Tint of the bare mud, sRGB; white keeps the photographed mud as it is. */
  readonly mudTint: string;
  /** Shallow pools the tide leaves on the flats, 0 for none to 1 for many. */
  readonly pools: number;
  /** Narrow tidal channels winding across the flats, 0 for none to 1 for a dense network. */
  readonly channels: number;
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
  /** Spotted deer (chital) grazing at the forest edge, as a number of animals. */
  readonly deer: number;
  /** Water buffalo grazing the open char, as a number of animals. */
  readonly buffalo: number;
  /** Salt pans on the open flats beyond the forest. */
  readonly saltPans: boolean;
  /** Wooden country boats moored along the banks. */
  readonly boats: number;
  readonly hills: Hills | null;
  /** What the page says this look draws, or null for the default. */
  readonly note: string | null;
}

const DEFAULT: Look = {
  turf: 0,
  turfColour: "#7a8f4c",
  mudTint: "#ffffff",
  pools: 0,
  channels: 0,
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
  deer: 0,
  buffalo: 0,
  saltPans: false,
  boats: 0,
  hills: null,
  note: null,
};

/** Keora leaves are a pale, yellowish green. */
const KEORA = { leafTint: "#a8c868" } as const;
/** Baen (Avicennia) leaves are grey-green, with pale undersides. */
const BAEN = { leafTint: "#9fb08a" } as const;

/**
 * Barguna coast (Tengragiri, also called Fatrar Ban, and the planted chars east of it): keora
 * planted at wide spacing on flats that the tide covers, uri grass (Porteresia coarctata) and
 * algae greening the mud between the stems, pools left by the ebb, nipa palms along the creeks,
 * and grey-brown silty water.
 */
const BARGUNA: Look = {
  ...DEFAULT,
  turf: 0.85,
  turfColour: "#6a8240",
  pools: 1,
  waterColour: "#867e6b",
  standSpacing: 6.5,
  understorey: 0.2,
  crown: "#d6e4a6",
  tufts: 3,
  nipa: true,
  leafTint: KEORA.leafTint,
  leafTintShare: 0.35,
  // The Tengragiri shore is eroding, so some plots surveyed in 2020 lie in water on the 2021 map.
  joinLand: true,
  standLevel: 0.45,
  note: "Around this plot the flats are drawn as the Barguna coast is described: keora planted at wide spacing, uri grass and algae on the mud between the stems, pools left by the ebb, nipa palms on the creek banks and grey-brown silty water. Where the 2021 map shows the plot in open water, a strip of mud joins it to the nearest forest. The tidal position sets how high and wet the flats are.",
};

/**
 * Hatiya, where the Meghna meets the sea: keora planted on newly risen chars, short grass on the
 * flats, a few water buffalo, as herds are kept on the coastal chars round Hatiya (Sandwip,
 * Companiganj, Subarnachar), and the heaviest silt load of the coast in the water.
 */
const HATIYA: Look = {
  ...DEFAULT,
  turf: 0.7,
  turfColour: "#748646",
  mudTint: "#f4ece0",
  pools: 0.9,
  channels: 0.2,
  waterColour: "#8f7c5e",
  standSpacing: 5.5,
  understorey: 0.3,
  crown: "#cfdfa0",
  tufts: 1.6,
  leafTint: KEORA.leafTint,
  leafTintShare: 0.3,
  joinLand: true,
  standLevel: 0.45,
  buffalo: 7,
  note: "Around this plot the chars are drawn as the Meghna estuary at Hatiya is described: keora planted on risen chars, short grass with a few water buffalo, as herds are kept on the coastal chars nearby, pools on the flats and brown water heavy with Meghna silt. The tidal position sets how high and wet the flats are.",
};

/**
 * Nijhum Dwip National Park: keora planted from 1972 on mudflats and sand flats, with gewa and
 * baen beneath, small creeks, and herds of spotted deer (chital) at the forest edge.
 */
const NIJHUM: Look = {
  ...DEFAULT,
  turf: 0.5,
  turfColour: "#7a8a50",
  mudTint: "#fff4e2",
  pools: 0.8,
  channels: 0.35,
  waterColour: "#8b806a",
  standSpacing: 4.8,
  understorey: 0.7,
  crown: "#c6d79c",
  tufts: 1.4,
  leafTint: KEORA.leafTint,
  leafTintShare: 0.2,
  joinLand: false,
  standLevel: 0.45,
  deer: 16,
  note: "Around this plot the forest is drawn as Nijhum Dwip National Park is described: keora planted on mud and sand flats with gewa and baen beneath, small creeks, and spotted deer grazing at the forest edge. The tidal position sets how high and wet the flats are.",
};

/**
 * Mirsharai, on the Feni and Chattogram coast: wide grey mudflats rising out of the bay, cut by
 * tidal channels, with young keora planted on them, and the hills of the Mirsharai range inland
 * to the east.
 */
const MIRSHARAI: Look = {
  ...DEFAULT,
  turf: 0.22,
  turfColour: "#6c8044",
  mudTint: "#e2e2e0",
  pools: 0.95,
  channels: 0.7,
  waterColour: "#7c776c",
  standSpacing: 5,
  understorey: 0.15,
  crown: "#d2e2a2",
  tufts: 0.8,
  leafTint: KEORA.leafTint,
  leafTintShare: 0.3,
  joinLand: true,
  standLevel: 0.45,
  hills: { bearing: 95, spread: 70, distance: 10_000, height: 260 },
  note: "Around this plot the coast is drawn as Mirsharai is described: wide grey mudflats cut by tidal channels, young keora planted on them, and the Mirsharai hills on the eastern horizon. The tidal position sets how high and wet the flats are.",
};

/**
 * Sitakunda (Guliakhali): a coast covered in green grass instead of sand, crossed by thin canals
 * that fill at high tide, with keora forest on both sides and the Sitakunda hills (Chandranath)
 * to the east.
 */
const SITAKUNDA: Look = {
  ...DEFAULT,
  turf: 1,
  turfColour: "#5f7f36",
  mudTint: "#e8e6e0",
  pools: 0.6,
  channels: 1,
  waterColour: "#7a7668",
  standSpacing: 6,
  understorey: 0.15,
  crown: "#d3e3a4",
  tufts: 2.6,
  leafTint: KEORA.leafTint,
  leafTintShare: 0.35,
  joinLand: true,
  standLevel: 0.45,
  hills: { bearing: 85, spread: 80, distance: 11_000, height: 320 },
  note: "Around this plot the coast is drawn as Guliakhali at Sitakunda is described: green grass instead of sand, crossed by thin canals that fill at high tide, keora forest on both sides, and the Sitakunda hills on the eastern horizon. The tidal position sets how high and wet the flats are.",
};

/**
 * Moheshkhali, the only hilly island of the country: baen (Avicennia) along its channels, grey
 * mud full of pencil roots, salt pans on the open flats, and the island's hills.
 */
const MOHESHKHALI: Look = {
  ...DEFAULT,
  turf: 0.15,
  turfColour: "#6e7a46",
  mudTint: "#e6e4de",
  pools: 0.7,
  channels: 0.3,
  waterColour: "#6c7365",
  standSpacing: 4.5,
  understorey: 0.4,
  crown: "#bccaa8",
  tufts: 0.6,
  leafTint: BAEN.leafTint,
  leafTintShare: 0.3,
  joinLand: true,
  standLevel: 0.45,
  saltPans: true,
  hills: { bearing: 125, spread: 55, distance: 5_000, height: 90 },
  note: "Around this plot the island is drawn as Moheshkhali is described: baen along the channels, grey mud full of pencil roots, salt pans on the open flats and the island's hills on the horizon. The tidal position sets how high and wet the flats are.",
};

/**
 * Gorakghata, the town and landing on the Moheshkhali channel: young baen with some keora on
 * the banks, country boats moored along the channel, and the Moheshkhali hills behind the town.
 */
const GORAKGHATA: Look = {
  ...DEFAULT,
  turf: 0.35,
  turfColour: "#6a7c44",
  mudTint: "#ece6dc",
  pools: 0.6,
  channels: 0.2,
  waterColour: "#6a7062",
  standSpacing: 4,
  understorey: 0.5,
  crown: "#bfcdaa",
  tufts: 1,
  leafTint: BAEN.leafTint,
  leafTintShare: 0.25,
  joinLand: true,
  standLevel: 0.45,
  boats: 9,
  hills: { bearing: 330, spread: 60, distance: 3_500, height: 90 },
  note: "Around this plot the bank is drawn as Gorakghata on the Moheshkhali channel is described: young baen with some keora, country boats moored along the channel and the Moheshkhali hills behind the town. The tidal position sets how high and wet the flats are.",
};

/**
 * The reference stands of natural mangrove: sundri, gewa and keora in a closed forest, gewa and
 * young trees crowding beneath, a dense web of creeks, nipa palms on their banks, no grass on
 * the shaded mud and dark water.
 */
const NATURAL: Look = {
  ...DEFAULT,
  turf: 0,
  mudTint: "#ddd2c2",
  pools: 0.3,
  channels: 0.8,
  waterColour: "#55503f",
  standSpacing: 3,
  understorey: 1.8,
  crown: "#aebf8c",
  tufts: 0.5,
  nipa: true,
  standLevel: 0.45,
  note: "Around this plot the forest is drawn as a natural mangrove forest of sundri, gewa and keora: a closed canopy with young trees crowding beneath, a dense web of creeks with nipa palms on their banks, bare shaded mud and dark water. The tidal position sets how high and wet the flats are.",
};

const LOOKS: Readonly<Record<string, Look>> = {
  "Borguna East": BARGUNA,
  "Borguna West": BARGUNA,
  Hatiya: HATIYA,
  "Nijhum Dwip": NIJHUM,
  Mirsharai: MIRSHARAI,
  Sitakunda: SITAKUNDA,
  Moheshkhali: MOHESHKHALI,
  Gorakghata: GORAKGHATA,
  "Sundarbans Delta": NATURAL,
};

/**
 * Across a transect from the sea inland the flats rise and dry out. Seaside stands are flooded by
 * every tide: low, wet mud with little grass, many pools and channels, and the youngest planting,
 * still close-spaced. Landward stands are flooded only by the highest tides: higher ground under
 * a closed grass cover, few pools, and the oldest planting, thinned out, with more undergrowth.
 */
function atPosition(look: Look, position: string): Look {
  if (look === DEFAULT || look.standLevel === null) return look;
  if (position === "Seaside") {
    return {
      ...look,
      turf: look.turf * 0.47,
      pools: look.pools * 1.06,
      channels: Math.min(1, look.channels * 1.3),
      tufts: look.tufts / 3,
      standSpacing: look.standSpacing * 0.8,
      understorey: look.understorey * 0.5,
      standLevel: 0.24,
    };
  }
  if (position === "Landward") {
    return {
      ...look,
      turf: Math.min(1, look.turf * 1.18),
      pools: look.pools * 0.92,
      channels: look.channels * 0.5,
      tufts: (look.tufts * 4) / 3,
      standSpacing: look.standSpacing * 1.15,
      understorey: look.understorey * 2.25,
      standLevel: 0.8,
    };
  }
  return look;
}

/** The look of a site, and of a plot at the given tidal position there when one is recorded. */
export function lookOf(site: string, position: string | null = null): Look {
  const look = LOOKS[site] ?? DEFAULT;
  return position === null ? look : atPosition(look, position);
}

/** Sites that have a look of their own. */
export const LOOKED_SITES: readonly string[] = Object.keys(LOOKS);
