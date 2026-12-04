import data from "../data/trees.json";

type Rows = Readonly<Record<string, readonly (readonly [number, number, number])[]>>;

export interface TreeFile {
  readonly species: readonly string[];
  readonly plots: Rows;
  readonly saplings: Rows;
}

export interface Tree {
  readonly species: string;
  /** Diameter at breast height in cm. */
  readonly dbh: number;
  /** Height in m. */
  readonly height: number;
}

const file = data as unknown as TreeFile;

const read = (rows: Rows, plotId: string): Tree[] =>
  (rows[plotId] ?? []).map(([s, dbh, height]) => ({
    species: file.species[s] ?? "Unknown",
    dbh,
    height,
  }));

/** The measured trees of one subplot, as recorded in the field. */
export const treesOf = (plotId: string): Tree[] => read(file.plots, plotId);

/** The measured saplings of one subplot. */
export const saplingsOf = (plotId: string): Tree[] => read(file.saplings, plotId);
