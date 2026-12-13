import data from "../data/trees.json";

type Stem =
  readonly [number, number, number] | readonly [number, number, number, number, number | null];
type Rows = Readonly<Record<string, readonly Stem[]>>;

export interface TreeFile {
  readonly species: readonly string[];
  readonly plots: Rows;
  readonly saplings: Rows;
}

/** Where a stem is recorded in the published data set. */
export interface StemRecord {
  /** File name in the published data set. */
  readonly file: string;
  /** Row in the file's only sheet; the header is row 1. */
  readonly row: number;
  /** The stem's number on the field sheet of its subplot, as recorded. */
  readonly fieldNo: number | null;
}

export interface Tree {
  readonly species: string;
  /** Diameter at breast height in cm. */
  readonly dbh: number;
  /** Height in m. */
  readonly height: number;
  readonly record?: StemRecord;
}

/** Files of the published data set; the Sundarbans reference plots (N) have files of their own. */
export function sourceFile(plotId: string, kind: "tree" | "sapling"): string {
  const stand = plotId.startsWith("N") ? "reference_sites" : "plantations";
  return `${stand}_${kind === "tree" ? "trees" : "saplings"}_raw_data.xlsx`;
}

const file = data as unknown as TreeFile;

const read = (rows: Rows, plotId: string, kind: "tree" | "sapling"): Tree[] =>
  (rows[plotId] ?? []).map((stem) => {
    const [s, dbh, height] = stem;
    const tree: Tree = { species: file.species[s] ?? "Unknown", dbh, height };
    if (stem.length === 3) return tree;
    return { ...tree, record: { file: sourceFile(plotId, kind), row: stem[3], fieldNo: stem[4] } };
  });

/** The measured trees of one subplot, as recorded in the field. */
export const treesOf = (plotId: string): Tree[] => read(file.plots, plotId, "tree");

/** The measured saplings of one subplot. */
export const saplingsOf = (plotId: string): Tree[] => read(file.saplings, plotId, "sapling");
