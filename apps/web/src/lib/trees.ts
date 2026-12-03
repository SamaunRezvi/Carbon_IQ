import data from "../data/trees.json";

export interface TreeFile {
  readonly species: readonly string[];
  readonly plots: Readonly<Record<string, readonly (readonly [number, number, number])[]>>;
}

export interface Tree {
  readonly species: string;
  /** Diameter at breast height in cm. */
  readonly dbh: number;
  /** Height in m. */
  readonly height: number;
}

const file = data as unknown as TreeFile;

/** The measured trees of one subplot, as recorded in the field. */
export function treesOf(plotId: string): Tree[] {
  return (file.plots[plotId] ?? []).map(([s, dbh, height]) => ({
    species: file.species[s] ?? "Unknown",
    dbh,
    height,
  }));
}

// Colour-blind-safe palette, handed out per plot in the order its species are listed.
export const PALETTE = [
  "#009e73",
  "#e69f00",
  "#56b4e9",
  "#cc79a7",
  "#d55e00",
  "#0072b2",
  "#f0e442",
];
