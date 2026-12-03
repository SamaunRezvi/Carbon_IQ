import { moveKm } from "./geo.js";
import { MAX_INDEX } from "./detectors.js";
import type { Rng } from "./prng.js";
import type { PlotRecord } from "./types.js";

/** A submitted record, the registered records it is compared with, and how severe the attack is. */
export interface Attempt {
  readonly submission: PlotRecord;
  readonly others: readonly PlotRecord[];
  readonly severity: number | null;
}

const without = (records: readonly PlotRecord[], id: string): PlotRecord[] =>
  records.filter((r) => r.id !== id);

export function tamperAttempts(
  records: readonly PlotRecord[],
  factors: readonly number[],
): Attempt[] {
  return records.flatMap((r) =>
    factors.map((factor) => ({
      submission: { ...r, observed: r.observed * factor },
      others: without(records, r.id),
      severity: factor,
    })),
  );
}

const OUT_OF_RANGE: readonly ((r: PlotRecord) => PlotRecord)[] = [
  (r) => ({ ...r, observed: -5 }),
  (r) => ({ ...r, observed: 0 }),
  (r) => ({ ...r, observed: Number.NaN }),
  (r) => ({ ...r, observed: MAX_INDEX * 3 }),
  (r) => ({ ...r, age: -3 }),
  (r) => ({ ...r, age: 250 }),
  (r) => ({ ...r, lat: r.lon, lon: r.lat }),
  (r) => ({ ...r, position: "Offshore" }),
  // Inside the physical limits but far above anything a plot of this kind holds.
  (r) => ({ ...r, observed: Math.min(MAX_INDEX * 0.5, r.observed * 20) }),
];

export function outOfRangeAttempts(records: readonly PlotRecord[]): Attempt[] {
  return records.map((r, i) => ({
    submission: (OUT_OF_RANGE[i % OUT_OF_RANGE.length] as (r: PlotRecord) => PlotRecord)(r),
    others: without(records, r.id),
    severity: null,
  }));
}

/** The same plot again under a new identifier, with a little noise in value and position. */
export function duplicateAttempts(records: readonly PlotRecord[], rng: Rng): Attempt[] {
  return records.map((r, i) => {
    const moved = moveKm(r.lat, r.lon, rng.between(0, 0.0015), rng.between(0, 2 * Math.PI));
    return {
      submission: {
        ...r,
        id: `DUP-${String(i)}`,
        lat: moved.lat,
        lon: moved.lon,
        observed: r.observed * (1 + rng.between(-0.02, 0.02)),
      },
      others: records,
      severity: null,
    };
  });
}

const DAY_MS = 86_400_000;

export function backdate(isoDate: string, days: number): string {
  return new Date(Date.parse(isoDate) - days * DAY_MS).toISOString().slice(0, 10);
}

export function backdateAttempts(
  records: readonly PlotRecord[],
  rng: Rng,
  days: readonly [number, number],
): Attempt[] {
  return records.map((r) => {
    const shift = Math.round(rng.between(days[0], days[1]));
    return {
      submission: { ...r, surveyedAt: backdate(r.surveyedAt, shift) },
      others: without(records, r.id),
      severity: shift,
    };
  });
}

/** Records from one site presented as belonging to another. */
export function copySiteAttempts(records: readonly PlotRecord[], rng: Rng): Attempt[] {
  const sites = [...new Set(records.map((r) => r.site))];
  return records.map((r) => ({
    submission: { ...r, site: rng.pick(sites.filter((s) => s !== r.site)) },
    others: without(records, r.id),
    severity: null,
  }));
}

export function shiftAttempts(
  records: readonly PlotRecord[],
  rng: Rng,
  distancesKm: readonly number[],
): Attempt[] {
  return records.flatMap((r) =>
    distancesKm.map((km) => {
      const moved = moveKm(r.lat, r.lon, km, rng.between(0, 2 * Math.PI));
      return {
        submission: { ...r, lat: moved.lat, lon: moved.lon },
        others: without(records, r.id),
        severity: km,
      };
    }),
  );
}

export interface BatchPair {
  /** Plots a dishonest submitter chose: the higher half of a random part of one site. */
  readonly selected: readonly PlotRecord[];
  /** Plots of the same size picked at random from the same site, for the false alarm rate. */
  readonly honest: readonly PlotRecord[];
}

export function selectiveBatches(
  records: readonly PlotRecord[],
  rng: Rng,
  repeats: number,
): BatchPair[] {
  const pairs: BatchPair[] = [];
  for (const site of new Set(records.map((r) => r.site))) {
    const own = records.filter((r) => r.site === site);
    if (own.length < 10) continue;
    for (let i = 0; i < repeats; i++) {
      const part = rng.sample(own, Math.round(own.length * 0.6));
      const high = [...part]
        .sort((a, b) => b.observed - a.observed)
        .slice(0, Math.ceil(part.length / 2));
      pairs.push({ selected: high, honest: rng.sample(own, high.length) });
    }
  }
  return pairs;
}
