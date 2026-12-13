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

/** The paper the soil method and the carbon equation come from. */
export const SOIL_PAPER = {
  citation:
    "Uddin, Abdul Aziz and Lovelock (2023), Importance of mangrove plantations for climate change mitigation in Bangladesh, Global Change Biology 29: 3331-3346",
  equation: "equation 1",
  licence: "CC BY 4.0",
  url: "https://doi.org/10.1111/gcb.16674",
  /** Lowest and highest loss on ignition (%) among the samples the equation was fitted to (Figure S2). */
  fittedLoi: [1.2, 6.8],
  /** The constant term in the caption of Figure S2, which differs from the printed equation 1. */
  supplementConstant: 1.0873,
} as const;

/**
 * Organic carbon in percent from loss on ignition in percent: equation 1 as printed in the
 * paper, fitted to 100 samples from these plots that were also run on an elemental analyser
 * (R2 0.72). The printed form is used because it reproduces the paper's own soil stocks; the
 * curve drawn in Figure S2 has a constant of 1.0873 instead of 0.3453.
 */
export function organicCarbonPercent(loi: number): number {
  return 0.1109 * loi * loi - 0.4383 * loi + 0.3453;
}

/**
 * Carbon in one layer, in Mg C per hectare: bulk density (g cm-3) times the layer's depth
 * interval (cm) times organic carbon (%), as in the paper. 1 g cm-2 is 100 Mg ha-1, and the
 * percent supplies the matching 1/100.
 */
export function layerStock(
  bulkDensity: number,
  thicknessCm: number,
  carbonPercent: number,
): number {
  return bulkDensity * thicknessCm * carbonPercent;
}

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
    /** Estimated from the published loss on ignition with the paper's equation 1. */
    readonly carbon: LayerCarbon;
  } | null;
}

export interface LayerCarbon {
  /** What equation 1 gives, in percent, before any check. */
  readonly equation: number;
  /**
   * Organic carbon used, in percent: zero where the equation falls below zero, and null where it
   * gives more carbon than the organic matter lost on ignition, which cannot be.
   */
  readonly percent: number | null;
  /** Mg C per hectare over the whole layer; null with the percent. */
  readonly stock: number | null;
  readonly floored: boolean;
  /** Loss on ignition above the highest value the equation was fitted on. */
  readonly beyondFit: boolean;
}

export interface SoilCarbon {
  /** Mg C per hectare in the top 1 m. Null unless all five layers have an estimate. */
  readonly total: number | null;
  /** Mg C per hectare in the layers with an estimate. */
  readonly kept: number;
  /** Depth in cm those layers cover. */
  readonly keptDepth: number;
  /** Layers with an estimate. */
  readonly estimated: number;
  /** Layers where the equation gave a value below zero. */
  readonly floored: number;
  /** Layers with a loss on ignition beyond the fitted range. */
  readonly beyondFit: number;
  /** Layers where the equation gave more carbon than organic matter, so no estimate. */
  readonly impossible: number;
}

/** Organic carbon and stock of one layer, with the checks that apply to the equation. */
export function layerCarbon(loi: number, bulkDensity: number, thicknessCm: number): LayerCarbon {
  const equation = organicCarbonPercent(loi);
  const percent = equation > loi ? null : Math.max(0, equation);
  return {
    equation,
    percent,
    stock: percent === null ? null : layerStock(bulkDensity, thicknessCm, percent),
    floored: equation < 0,
    beyondFit: loi > SOIL_PAPER.fittedLoi[1],
  };
}

export interface SoilProfile {
  readonly layers: readonly SoilLayer[];
  readonly sampled: number;
  readonly carbon: SoilCarbon;
  /** Where the carbon method comes from; carried here so the page does not bundle the data. */
  readonly paper: typeof SOIL_PAPER;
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
        // The published figure is used: through the equation it gives the paper's soil carbon,
        // while the weights give plantation stocks a fraction of the paper's.
        carbon: layerCarbon(loi, bulkDensity, l.bottom - l.top),
      },
    };
  });
  return {
    layers,
    sampled: rows.length,
    carbon: carbonOf(layers),
    paper: SOIL_PAPER,
    setAside,
    bulkDensityRange: BULK_DENSITY_RANGE,
  };
}

function carbonOf(layers: readonly SoilLayer[]): SoilCarbon {
  let kept = 0;
  let keptDepth = 0;
  let estimated = 0;
  let floored = 0;
  let beyondFit = 0;
  let impossible = 0;
  for (const l of layers) {
    if (l.sample === null) continue;
    const c = l.sample.carbon;
    if (c.beyondFit) beyondFit += 1;
    if (c.stock === null) {
      impossible += 1;
      continue;
    }
    kept += c.stock;
    keptDepth += l.bottom - l.top;
    estimated += 1;
    if (c.floored) floored += 1;
  }
  const whole = estimated === file.layers.length;
  return { total: whole ? kept : null, kept, keptDepth, estimated, floored, beyondFit, impossible };
}

/** The soil carbon of every plot with kept samples, for the assistant. */
export function soilCarbonByPlot(): readonly {
  readonly id: string;
  readonly layers: number;
  readonly carbon: SoilCarbon;
}[] {
  return Object.keys(file.plots).flatMap((id) => {
    const soil = soilOf(id);
    return soil === null || soil.sampled === 0
      ? []
      : [{ id, layers: soil.sampled, carbon: soil.carbon }];
  });
}
