import data from "../data/soil.json";

type Row = readonly [number, string | null, number, number, number, number];

interface SoilFile {
  readonly source: {
    readonly title: string;
    readonly attribution: string;
    readonly licence: string;
    readonly url: string;
  };
  readonly layers: readonly {
    readonly layer: number;
    readonly top: number;
    readonly bottom: number;
    readonly coredTop: number;
    readonly coredBottom: number;
  }[];
  readonly plots: Readonly<Record<string, readonly Row[]>>;
  readonly setAside: readonly { readonly sampleId: string; readonly reason: string }[];
}

const file = data as unknown as SoilFile;

// Within this, the published percentage and the one from the weights count as the same.
const AGREE_WITHIN = 0.01;

export interface SoilLayer {
  readonly layer: number;
  /** Depths in cm. */
  readonly top: number;
  readonly bottom: number;
  readonly coredTop: number;
  readonly coredBottom: number;
  /** Null when no sample of this layer was kept for the plot. */
  readonly sample: {
    readonly sampledAt: string | null;
    /** g cm-3 */
    readonly bulkDensity: number;
    readonly dryMass: number;
    readonly ashMass: number;
    /** Loss on ignition in percent, as published. */
    readonly loi: number;
    /** Loss on ignition worked out from the two weights, in percent. */
    readonly loiFromWeights: number;
    readonly agrees: boolean;
  } | null;
}

export interface SoilProfile {
  readonly layers: readonly SoilLayer[];
  readonly sampled: number;
  /** Samples of this plot left out at import, with the reason. */
  readonly setAside: readonly { readonly sampleId: string; readonly reason: string }[];
  /** Lowest and highest bulk density of every kept sample, so all plots share one scale. */
  readonly bulkDensityRange: readonly [number, number];
}

/** Lowest and highest bulk density across every kept sample, for a shared colour scale. */
export const BULK_DENSITY_RANGE: readonly [number, number] = (() => {
  const all = Object.values(file.plots).flatMap((rows) => rows.map((r) => r[2]));
  return [Math.min(...all), Math.max(...all)];
})();

/** All five layers for a plot, with the kept sample of each or null. Null when nothing was kept. */
export function soilOf(plotId: string): SoilProfile | null {
  const rows = file.plots[plotId] ?? [];
  const setAside = file.setAside.filter((s) => s.sampleId.startsWith(`${plotId}D`));
  if (rows.length === 0 && setAside.length === 0) return null;
  const layers = file.layers.map((l): SoilLayer => {
    const row = rows.find((r) => r[0] === l.layer);
    if (row === undefined) return { ...l, sample: null };
    const [, sampledAt, bulkDensity, dryMass, ashMass, loi] = row;
    const loiFromWeights = (100 * (dryMass - ashMass)) / dryMass;
    return {
      ...l,
      sample: {
        sampledAt,
        bulkDensity,
        dryMass,
        ashMass,
        loi,
        loiFromWeights,
        agrees: Math.abs(loi - loiFromWeights) < AGREE_WITHIN,
      },
    };
  });
  return { layers, sampled: rows.length, setAside, bulkDensityRange: BULK_DENSITY_RANGE };
}
