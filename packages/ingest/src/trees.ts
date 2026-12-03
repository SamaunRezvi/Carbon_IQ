import type { Tree } from "./mangrove.js";

/** Compact tree file: a species list, then per subplot rows of [species index, dbh cm, height m]. */
export interface TreeFile {
  readonly species: readonly string[];
  readonly plots: Readonly<Record<string, readonly (readonly [number, number, number])[]>>;
}

export function toTreeFile(trees: ReadonlyMap<string, readonly Tree[]>): TreeFile {
  const species = [
    ...new Set([...trees.values()].flatMap((list) => list.map((t) => t.species))),
  ].sort();
  const index = new Map(species.map((name, i) => [name, i]));
  const plots = Object.fromEntries(
    [...trees.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, list]) => [
        id,
        list.map((t) => [index.get(t.species) ?? 0, t.dbh, t.height] as const),
      ]),
  );
  return { species, plots };
}
