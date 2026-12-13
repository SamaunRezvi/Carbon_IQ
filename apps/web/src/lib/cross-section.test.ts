import { describe, expect, it } from "vitest";
import { CARBON_FRACTION, plotBiomass } from "./biomass";
import {
  SLAB_THICKNESS,
  hasPneumatophores,
  sectionLayers,
  sectionLayout,
  sectionPools,
} from "./cross-section";
import { soilOf } from "./soil";
import { saplingsOf, treesOf } from "./trees";

describe("plot cross-section", () => {
  const trees = treesOf("WT5P1SP1");
  const saplings = saplingsOf("WT5P1SP1");

  it("places trees in the 10 m circle and saplings in the 3 m circle, inside the slab", () => {
    const stems = sectionLayout("WT5P1SP1", trees, saplings);
    expect(stems).toHaveLength(trees.length + saplings.length);
    for (const s of stems) {
      expect(Math.abs(s.x)).toBeLessThanOrEqual(s.kind === "tree" ? 10 : 3);
      expect(Math.abs(s.z)).toBeLessThan(SLAB_THICKNESS / 2);
    }
    expect(stems[0]?.tag).toBe("T1");
    expect(stems[trees.length]?.tag).toBe("S1");
    // Drawn, but the same every time for a plot.
    expect(sectionLayout("WT5P1SP1", trees, saplings)).toEqual(stems);
  });

  it("splits biomass carbon into above ground and roots", () => {
    const pools = sectionPools(trees, saplings, soilOf("WT5P1SP1"));
    const b = plotBiomass(trees, saplings);
    expect(pools.above + pools.roots).toBeCloseTo(b.carbon, 9);
    expect(pools.roots).toBeCloseTo((b.trees.bgb + b.saplings.bgb) * CARBON_FRACTION.root, 9);
  });

  it("gives soil carbon only where the soil panel has it", () => {
    expect(sectionPools(trees, saplings, null).soil).toBeNull();
    // CT1P1SP2 has every layer estimated; see the soil tests.
    expect(sectionPools([], [], soilOf("CT1P1SP2")).soil).toBeCloseTo(92.139, 3);
  });

  it("labels each layer with its measured density and estimated carbon", () => {
    const soil = soilOf("CT1P1SP2");
    const layers = sectionLayers(soil?.layers ?? []);
    expect(layers).toHaveLength(5);
    expect(layers[0]?.label[0]).toBe("0 to 10 cm");
    expect(layers[0]?.label[1]).toMatch(
      /^\d\.\d\d g cm-3, (\d+\.\d Mg C ha-1|carbon counted as 0)$/,
    );
  });

  it("draws breathing roots for keora and baen only", () => {
    expect(hasPneumatophores("Sonneratia apetala")).toBe(true);
    expect(hasPneumatophores("Avcennia marina")).toBe(true);
    expect(hasPneumatophores("Excoecaria agallocha")).toBe(false);
  });
});
