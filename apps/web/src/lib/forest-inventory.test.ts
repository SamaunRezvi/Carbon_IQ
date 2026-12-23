import { describe, expect, it } from "vitest";
import data from "../data/trees.json";
import { PLOT_RADIUS, plotBiomass, treeBiomass } from "./biomass";
import {
  DATASET_AGB,
  DATASET_AGB_SPECIES,
  INVENTORY_AGB,
  standKind,
  type StandKind,
} from "./forest-inventory";
import { speciesAgb } from "./species-allometry";

describe("forest inventory comparison", () => {
  it("sorts plots into plantation and reference stands", () => {
    expect(standKind("NT4P2SP3")).toBe("reference");
    expect(standKind("ET3P1SP2")).toBe("plantation");
    expect(standKind("WT1P1SP1")).toBe("plantation");
  });

  it("keeps the data set means equal to what the plot data give", () => {
    const file = data as unknown as {
      species: string[];
      plots: Record<string, [number, number, number][]>;
      saplings: Record<string, [number, number, number][]>;
    };
    const read = (rows: [number, number, number][] | undefined) =>
      (rows ?? []).map(([s, dbh, height]) => ({ species: file.species[s] ?? "", dbh, height }));
    const ids = new Set([...Object.keys(file.plots), ...Object.keys(file.saplings)]);
    const agb: Record<StandKind, number[]> = { plantation: [], reference: [] };
    for (const id of ids) {
      const p = plotBiomass(read(file.plots[id]), read(file.saplings[id]));
      agb[standKind(id)].push(p.trees.agb + p.saplings.agb);
    }
    for (const kind of ["plantation", "reference"] as const) {
      const values = agb[kind];
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      expect(values).toHaveLength(DATASET_AGB[kind].subplots);
      expect(Math.abs(mean - DATASET_AGB[kind].mean)).toBeLessThan(0.05);
    }
  });

  it("places the plantation mean within 10% of the inventory's mangrove plantation figure", () => {
    const bfi = INVENTORY_AGB.plantation[0]?.agb ?? 0;
    expect(Math.abs(DATASET_AGB.plantation.mean - bfi) / bfi).toBeLessThan(0.1);
  });

  it("keeps the species equation means equal to what the plot data give", () => {
    const file = data as unknown as {
      species: string[];
      plots: Record<string, [number, number, number][]>;
      saplings: Record<string, [number, number, number][]>;
    };
    const ids = new Set([...Object.keys(file.plots), ...Object.keys(file.saplings)]);
    const sum: Record<StandKind, number> = { plantation: 0, reference: 0 };
    const count: Record<StandKind, number> = { plantation: 0, reference: 0 };
    for (const id of ids) {
      const kind = standKind(id);
      count[kind] += 1;
      const sets = [
        [file.plots[id], PLOT_RADIUS.tree],
        [file.saplings[id], PLOT_RADIUS.sapling],
      ] as const;
      for (const [rows, radius] of sets) {
        const perHa = 10000 / (Math.PI * radius * radius) / 1000;
        for (const [s, dbh, height] of rows ?? []) {
          const species = file.species[s] ?? "";
          const kg = speciesAgb(species, dbh, height) ?? treeBiomass({ species, dbh, height }).agb;
          sum[kind] += kg * perHa;
        }
      }
    }
    for (const kind of ["plantation", "reference"] as const) {
      expect(Math.abs(sum[kind] / count[kind] - DATASET_AGB_SPECIES[kind])).toBeLessThan(0.05);
    }
  });

  it("gives species equations that match a weighed tree", () => {
    expect(speciesAgb("Heritiera fomes", 10, 8)).toBeCloseTo(
      1.0103 * Math.exp(-1.9944 + 2.4603 * Math.log(10)),
      6,
    );
    expect(speciesAgb("Acanthus ilicifolius", 3, 2)).toBeNull();
    expect(speciesAgb("Avcennia marina", 10, 8)).toBe(speciesAgb("Avicennia marina", 10, 8));
  });
});
