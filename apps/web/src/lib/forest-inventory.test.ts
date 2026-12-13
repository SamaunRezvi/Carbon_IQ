import { describe, expect, it } from "vitest";
import data from "../data/trees.json";
import { plotBiomass } from "./biomass";
import { DATASET_AGB, INVENTORY_AGB, standKind, type StandKind } from "./forest-inventory";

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
});
