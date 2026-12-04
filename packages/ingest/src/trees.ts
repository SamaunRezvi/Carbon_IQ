import type { Tree } from "./mangrove.js";

type Rows = Readonly<Record<string, readonly (readonly [number, number, number])[]>>;

/**
 * Compact file for the plot twin: one species list, then per subplot rows of
 * [species index, dbh cm, height m] for trees and for saplings.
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
          list.map((t) => [index.get(t.species) ?? 0, t.dbh, t.height] as const),
        ]),
    );
  return { species, plots: rows(trees), saplings: rows(saplings) };
}
