import type { Tree } from "./mangrove.js";

type Stem =
  readonly [number, number, number] | readonly [number, number, number, number, number | null];
type Rows = Readonly<Record<string, readonly Stem[]>>;

/**
 * Compact file for the plot twin: one species list, then per subplot rows of
 * [species index, dbh cm, height m, sheet row, field number] for trees and for saplings.
 * The last two are left out when the sheet row is not known.
 */
export interface TreeFile {
  readonly species: readonly string[];
  readonly plots: Rows;
  readonly saplings: Rows;
}

export function toTreeFile(
  trees: ReadonlyMap<string, readonly Tree[]>,
  saplings: ReadonlyMap<string, readonly Tree[]> = new Map(),
): TreeFile {
  const all = [...trees.values(), ...saplings.values()];
  const species = [...new Set(all.flatMap((list) => list.map((t) => t.species)))].sort();
  const index = new Map(species.map((name, i) => [name, i]));
  const rows = (map: ReadonlyMap<string, readonly Tree[]>): Rows =>
    Object.fromEntries(
      [...map.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, list]) => [
          id,
          list.map((t): Stem => {
            const s = index.get(t.species) ?? 0;
            return t.record === undefined
              ? [s, t.dbh, t.height]
              : [s, t.dbh, t.height, t.record.row, t.record.fieldNo];
          }),
        ]),
    );
  return { species, plots: rows(trees), saplings: rows(saplings) };
}
