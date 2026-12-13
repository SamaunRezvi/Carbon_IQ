import { CARBON_FRACTION, PLOT_RADIUS, plotBiomass, type TreeInput } from "./biomass";
import type { SoilLayer, SoilProfile } from "./soil";
import { between, hashString, rng } from "./twin/random";

/**
 * The plot cross-section of the twin (mode 5): the stand above ground, its soil layers below
 * and drawn roots between. Pure helpers; the 3D view is in twin/cross-section-view.
 */

/** Below the ground the section is drawn this many times deeper than it is, so 1 m reads. */
export const BELOW_GROUND_EXAGGERATION = 6;

/** Thickness of the drawn slab across the section, in metres. */
export const SLAB_THICKNESS = 4;

export interface SectionStem {
  readonly kind: "tree" | "sapling";
  /** T1, T2 for trees and S1, S2 for saplings, as in the records table. */
  readonly tag: string;
  readonly species: string;
  readonly dbh: number;
  readonly height: number;
  /** Drawn place along the section and across the slab, in metres from the plot centre. */
  readonly x: number;
  readonly z: number;
}

/**
 * Where each stem stands in the section. The survey records no positions, so they are drawn:
 * trees spread in record order across the 10 m radius circle they were measured in, saplings
 * across the 3 m circle, each nudged a little so the stand does not look planted in a row.
 */
export function sectionLayout(
  plotId: string,
  trees: readonly TreeInput[],
  saplings: readonly TreeInput[],
): SectionStem[] {
  const r = rng(hashString(`${plotId}-section`));
  const across = SLAB_THICKNESS / 2 - 0.5;
  const spread = (list: readonly TreeInput[], kind: "tree" | "sapling"): SectionStem[] => {
    const reach = (kind === "tree" ? PLOT_RADIUS.tree : PLOT_RADIUS.sapling) - 0.4;
    const step = (2 * reach) / Math.max(list.length, 1);
    return list.map((t, i) => ({
      kind,
      tag: `${kind === "tree" ? "T" : "S"}${String(i + 1)}`,
      species: t.species,
      dbh: t.dbh,
      height: t.height,
      x: -reach + step * (i + 0.5) + between(r, -0.3, 0.3) * step,
      z: between(r, -across, across),
    }));
  };
  return [...spread(trees, "tree"), ...spread(saplings, "sapling")];
}

/** The three carbon pools of the section, Mg C per hectare. They are not added together. */
export interface SectionPools {
  /** Stems, branches and leaves of trees and saplings: half of above-ground biomass. */
  readonly above: number;
  /** Roots of trees and saplings: 0.39 of root biomass. */
  readonly roots: number;
  /** Soil to 1 m, or null when some layer has no estimate. */
  readonly soil: number | null;
  /** Soil carbon over the layers that do have an estimate, and their depth in cm. */
  readonly soilKept: number;
  readonly soilKeptDepth: number;
}

export function sectionPools(
  trees: readonly TreeInput[],
  saplings: readonly TreeInput[],
  soil: SoilProfile | null,
): SectionPools {
  const b = plotBiomass(trees, saplings);
  return {
    above: (b.trees.agb + b.saplings.agb) * CARBON_FRACTION.stem,
    roots: (b.trees.bgb + b.saplings.bgb) * CARBON_FRACTION.root,
    soil: soil?.carbon.total ?? null,
    soilKept: soil?.carbon.kept ?? 0,
    soilKeptDepth: soil?.carbon.keptDepth ?? 0,
  };
}

/** One soil layer as the section shows it. */
export interface SectionLayer {
  /** Depths in cm. */
  readonly top: number;
  readonly bottom: number;
  /** Null when no sample of the layer was kept. */
  readonly bulkDensity: number | null;
  /** Two lines of text beside the layer. */
  readonly label: readonly [string, string];
}

export function sectionLayers(layers: readonly SoilLayer[]): SectionLayer[] {
  return layers.map((l) => {
    const depth = `${String(l.top)} to ${String(l.bottom)} cm`;
    if (l.sample === null) {
      return { top: l.top, bottom: l.bottom, bulkDensity: null, label: [depth, "no sample kept"] };
    }
    const c = l.sample.carbon;
    const carbon =
      c.stock === null
        ? "carbon not estimated"
        : c.floored
          ? "carbon counted as 0"
          : `${c.stock.toFixed(1)} Mg C ha-1`;
    return {
      top: l.top,
      bottom: l.bottom,
      bulkDensity: l.sample.bulkDensity,
      label: [depth, `${l.sample.bulkDensity.toFixed(2)} g cm-3, ${carbon}`],
    };
  });
}

/** Genera drawn with breathing roots (pneumatophores) rising from their cable roots. */
export function hasPneumatophores(species: string): boolean {
  return /^(sonneratia|avicennia|avcennia)\b/i.test(species.trim());
}
