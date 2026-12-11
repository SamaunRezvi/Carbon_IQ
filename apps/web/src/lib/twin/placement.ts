import type { SiteMap } from "./site-map";

/**
 * Where on the site map a plot is shown, so that its tidal position reads true: a seaside plot
 * beside open water, a middle plot deep in the forest, a landward plot at the forest edge that
 * faces fields or villages, away from the water. When the map at the plot's GPS point already
 * fits its tidal position, the plot stays there. Otherwise it is shown at the nearest place that
 * fits, and the page says how far that is. The 10 m map of 2021 and a GPS point taken in 2020
 * under a canopy can disagree by tens of metres, and shores have moved since.
 */

/** WorldCover classes. */
const TREES = 10;
const GRASS = 30;
const CROPS = 40;
const BUILT = 50;
const WATER = 80;
const MANGROVE = 95;

/** How far from the GPS point a better place is looked for, in metres. */
const SEARCH = 2500;

export type PlacementReason = "seaside" | "middle" | "landward" | "landward-inland";

export interface Placement {
  /** Where the plot is shown, as [longitude, latitude]. */
  readonly location: readonly [number, number];
  /** Distance from the surveyed position, in metres; 0 when the plot is shown where it was surveyed. */
  readonly moved: number;
  readonly reason: PlacementReason | null;
}

interface Fields {
  readonly forest: Uint8Array;
  /** Distances in cells: to wide open water, to anything not forest, to fields and villages. */
  readonly toWater: Float32Array;
  readonly toOpen: Float32Array;
  readonly toLand: Float32Array;
  readonly toForest: Float32Array;
}

const cache = new WeakMap<SiteMap, Fields>();

/** Distance in cells from every cell to the nearest target cell, by a two-pass chamfer. */
function distance(target: (k: number) => boolean, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  for (let k = 0; k < d.length; k += 1) d[k] = target(k) ? 0 : 1e9;
  const diagonal = Math.SQRT2;
  const at = (i: number, j: number): number =>
    i < 0 || j < 0 || i >= w || j >= h ? 1e9 : (d[j * w + i] ?? 1e9);
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const k = j * w + i;
      d[k] = Math.min(
        d[k] ?? 1e9,
        at(i - 1, j) + 1,
        at(i, j - 1) + 1,
        at(i - 1, j - 1) + diagonal,
        at(i + 1, j - 1) + diagonal,
      );
    }
  }
  for (let j = h - 1; j >= 0; j -= 1) {
    for (let i = w - 1; i >= 0; i -= 1) {
      const k = j * w + i;
      d[k] = Math.min(
        d[k] ?? 1e9,
        at(i + 1, j) + 1,
        at(i, j + 1) + 1,
        at(i + 1, j + 1) + diagonal,
        at(i - 1, j + 1) + diagonal,
      );
    }
  }
  return d;
}

function fieldsOf(map: SiteMap): Fields {
  const known = cache.get(map);
  if (known !== undefined) return known;
  const { width: w, height: h } = map.grid;
  const cls = (k: number): number => map.cover[k] ?? WATER;
  const forest = new Uint8Array(w * h);
  for (let k = 0; k < forest.length; k += 1) {
    const c = cls(k);
    forest[k] = c === MANGROVE || c === TREES ? 1 : 0;
  }
  // Open water is a river or the sea, not a creek: water at least 25 m from its banks, grown
  // back out to those banks.
  const toBank = distance((k) => cls(k) !== WATER, w, h);
  const toCore = distance((k) => (toBank[k] ?? 0) >= 2.5, w, h);
  const toWater = distance((k) => cls(k) === WATER && (toCore[k] ?? 1e9) <= 2.5, w, h);
  const toOpen = distance((k) => forest[k] === 0, w, h);
  const toLand = distance(
    (k) => {
      const c = cls(k);
      return c === CROPS || c === BUILT || c === GRASS;
    },
    w,
    h,
  );
  const toForest = distance((k) => forest[k] === 1, w, h);
  const fields = { forest, toWater, toOpen, toLand, toForest };
  cache.set(map, fields);
  return fields;
}

export function placeByPosition(
  map: SiteMap,
  location: readonly [number, number],
  position: string | null,
): Placement {
  const stay: Placement = { location, moved: 0, reason: null };
  if (position !== "Seaside" && position !== "Middle" && position !== "Landward") return stay;
  const g = map.grid;
  const dLon = (g.east - g.west) / g.width;
  const dLat = (g.north - g.south) / g.height;
  const [lon, lat] = location;
  const mx = dLon * 111_320 * Math.cos((lat * Math.PI) / 180);
  const my = dLat * 111_320;
  const ci = Math.round((lon - g.west) / dLon - 0.5);
  const cj = Math.round((g.north - lat) / dLat - 0.5);
  if (ci < 0 || cj < 0 || ci >= g.width || cj >= g.height) return stay;
  const f = fieldsOf(map);
  const value = (field: Float32Array, i: number, j: number): number =>
    field[j * g.width + i] ?? 1e9;
  const isForest = (i: number, j: number): boolean => f.forest[j * g.width + i] === 1;

  const ri = Math.ceil(SEARCH / mx);
  const rj = Math.ceil(SEARCH / my);
  const metres = (i: number, j: number): number => Math.hypot((i - ci) * mx, (j - cj) * my);
  /** The nearest forest cell that passes, or the best by score when one is given. */
  const search = (
    pass: (i: number, j: number) => boolean,
    score: (i: number, j: number) => number = metres,
    reach = SEARCH,
  ): [number, number] | null => {
    let best: [number, number] | null = null;
    let bestScore = Infinity;
    for (let j = Math.max(0, cj - rj); j <= Math.min(g.height - 1, cj + rj); j += 1) {
      for (let i = Math.max(0, ci - ri); i <= Math.min(g.width - 1, ci + ri); i += 1) {
        if (!isForest(i, j) || metres(i, j) > reach || !pass(i, j)) continue;
        const s = score(i, j);
        if (s < bestScore) {
          bestScore = s;
          best = [i, j];
        }
      }
    }
    return best;
  };
  const moveTo = (cell: [number, number] | null, reason: PlacementReason): Placement =>
    cell === null
      ? stay
      : {
          location: [g.west + (cell[0] + 0.5) * dLon, g.north - (cell[1] + 0.5) * dLat],
          moved: Math.round(metres(cell[0], cell[1])),
          reason,
        };

  if (position === "Seaside") {
    // Within about 35 m of open water, on the forest side of the shore.
    const beside = (i: number, j: number): boolean => value(f.toWater, i, j) <= 3.5;
    if (beside(ci, cj) && value(f.toForest, ci, cj) <= 3) return stay;
    return moveTo(
      search((i, j) => value(f.toWater, i, j) >= 1.5 && beside(i, j)),
      "seaside",
    );
  }
  if (position === "Middle") {
    // Deep in the forest: as far from its edges as the forest within a kilometre allows, up to
    // 250 m.
    let deepest = 0;
    search(
      (i, j) => {
        deepest = Math.max(deepest, value(f.toOpen, i, j));
        return false;
      },
      metres,
      1000,
    );
    const enough = Math.min(25, deepest * 0.7);
    if (isForest(ci, cj) && value(f.toOpen, ci, cj) >= enough) return stay;
    return moveTo(
      search((i, j) => value(f.toOpen, i, j) >= enough),
      "middle",
    );
  }
  // Landward: the forest edge that faces fields or villages, well away from open water.
  const inland = (i: number, j: number): boolean => value(f.toWater, i, j) >= 15;
  if (isForest(ci, cj) && value(f.toLand, ci, cj) <= 6 && inland(ci, cj)) return stay;
  const edge = search((i, j) => {
    const d = value(f.toLand, i, j);
    return d >= 1.5 && d <= 4 && inland(i, j);
  });
  if (edge !== null) return moveTo(edge, "landward");
  // No fields or villages near: the side of the forest furthest from open water.
  if (isForest(ci, cj) && value(f.toWater, ci, cj) >= 30) return stay;
  return moveTo(
    search(
      (i, j) => value(f.toOpen, i, j) <= 4,
      (i, j) => -value(f.toWater, i, j) + metres(i, j) / 200,
    ),
    "landward-inland",
  );
}
