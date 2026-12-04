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
