/** A plot a visitor describes themselves, kept on their own device. */

export type Position = "Seaside" | "Middle" | "Landward";
export const POSITIONS: readonly Position[] = ["Seaside", "Middle", "Landward"];

export interface Plant {
  readonly species: string;
  /** Diameter at breast height (1.37 m) in cm. */
  readonly dbh: number;
  /** Height in m. */
  readonly height: number;
  readonly sapling: boolean;
}

export interface MyPlot {
  readonly site: string;
  readonly position: Position;
  readonly ageYears: number;
  readonly plants: readonly Plant[];
}

/** One surveyed stand the model gave an estimate for. */
export interface Stand {
  readonly site: string;
  readonly position: string | null;
  readonly ageYears: number;
  readonly point: number;
}

export interface Indicative {
  readonly point: number;
  readonly lower: number;
  readonly haircut: number;
  /** The surveyed stand ages the figure was read between. */
  readonly from: readonly [number, number];
  readonly stands: number;
  /** True when the age lies outside the surveyed ages, so the nearest one was used. */
  readonly outside: boolean;
  /** True when no surveyed stand at this site shares the tidal position. */
  readonly anyPosition: boolean;
}

export const LIMITS = {
  plants: 200,
  dbh: [0.5, 150],
  height: [0.3, 50],
  age: [1, 60],
} as const;

/** Diameter squared times height, added over the trees; saplings are left out, as in the survey. */
export function structureIndex(plants: readonly Plant[]): number {
  return plants.filter((p) => !p.sapling).reduce((s, p) => s + p.dbh * p.dbh * p.height, 0);
}

export function plantProblem(p: Plant): string | null {
  const [dl, dh] = LIMITS.dbh;
  const [hl, hh] = LIMITS.height;
  if (!Number.isFinite(p.dbh) || p.dbh < dl || p.dbh > dh)
    return `Diameter must be ${String(dl)} to ${String(dh)} cm`;
  if (!Number.isFinite(p.height) || p.height < hl || p.height > hh)
    return `Height must be ${String(hl)} to ${String(hh)} m`;
  return null;
}

/**
 * Reads an estimate for a described stand off the model's estimates for surveyed stands at the
 * same site and tidal position, between the two nearest ages. It never extrapolates: past the
 * surveyed ages it holds the nearest one. The lower bound uses the site's own calibrated factor.
 */
export function indicate(
  plot: Pick<MyPlot, "site" | "position" | "ageYears">,
  stands: readonly Stand[],
  quantile: number,
): Indicative | null {
  const atSite = stands.filter((s) => s.site === plot.site);
  const same = atSite.filter((s) => s.position === plot.position);
  const pool = same.length > 0 ? same : atSite;
  if (pool.length === 0) return null;

  // One value per age: stands of the same age and position share an estimate.
  const byAge = new Map<number, number[]>();
  for (const s of pool) byAge.set(s.ageYears, [...(byAge.get(s.ageYears) ?? []), s.point]);
  const ages = [...byAge.keys()].sort((a, b) => a - b);
  const at = (age: number): number => {
    const v = byAge.get(age) ?? [];
    return v.reduce((a, b) => a + b, 0) / Math.max(v.length, 1);
  };

  const age = plot.ageYears;
  const first = ages[0] ?? age;
  const last = ages[ages.length - 1] ?? age;
  let point: number;
  let from: [number, number];
  if (age <= first) {
    point = at(first);
    from = [first, first];
  } else if (age >= last) {
    point = at(last);
    from = [last, last];
  } else {
    const hi = ages.findIndex((a) => a >= age);
    const b = ages[hi] ?? last;
    const a = ages[hi - 1] ?? b;
    const t = b === a ? 0 : (age - a) / (b - a);
    point = at(a) + (at(b) - at(a)) * t;
    from = [a, b];
  }
  const keep = Math.exp(-quantile);
  return {
    point,
    lower: point * keep,
    haircut: 1 - keep,
    from,
    stands: pool.length,
    outside: age < first || age > last,
    anyPosition: same.length === 0,
  };
}
