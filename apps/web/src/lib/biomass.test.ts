import { describe, expect, it } from "vitest";
import data from "../data/trees.json";
import {
  agbChaveMangrove,
  agbMahmoodApetala,
  bgbKomiyama,
  perHectare,
  plotBiomass,
  treeBiomass,
} from "./biomass";

describe("equations of Supporting Table S1", () => {
  it("follows Mahmood et al. (2019) for planted Sonneratia apetala", () => {
    const want = Math.exp(-1.7608 + 2.0077 * Math.log(20) + 0.2981 * Math.log(15));
    expect(agbMahmoodApetala(20, 15)).toBeCloseTo(want, 10);
    expect(agbMahmoodApetala(20, 15)).toBeCloseTo(157.75, 2);
  });

  it("follows the Chave et al. (2005) mangrove model at the site wood density", () => {
    const l = Math.log(20);
    const want = 0.752 * Math.exp(-1.349 + 1.98 * l + 0.207 * l ** 2 - 0.0281 * l ** 3);
    expect(agbChaveMangrove(20)).toBeCloseTo(want, 10);
  });

  it("follows Komiyama et al. (2008) for roots", () => {
    expect(bgbKomiyama(20)).toBeCloseTo(0.199 * 0.752 ** 0.899 * 20 ** 2.22, 10);
  });
});

describe("treeBiomass", () => {
  it("uses Mahmood for S. apetala and Chave for every other species", () => {
    expect(treeBiomass({ species: "Sonneratia apetala", dbh: 20, height: 15 }).equation).toBe(
      "mahmood-apetala",
    );
    expect(treeBiomass({ species: "Avicennia officinalis", dbh: 20, height: 15 }).equation).toBe(
      "chave-mangrove",
    );
  });

  it("counts stems at 0.50 and roots at 0.39 carbon", () => {
    const b = treeBiomass({ species: "Excoecaria agallocha", dbh: 12, height: 8 });
    expect(b.carbon).toBeCloseTo(0.5 * b.agb + 0.39 * b.bgb, 10);
  });

  it("flags an S. apetala outside the fitted range", () => {
    expect(treeBiomass({ species: "Sonneratia apetala", dbh: 51, height: 20 }).outsideRange).toBe(
      true,
    );
    expect(treeBiomass({ species: "Sonneratia apetala", dbh: 2, height: 2 }).outsideRange).toBe(
      true,
    );
    expect(treeBiomass({ species: "Heritiera fomes", dbh: 51, height: 20 }).outsideRange).toBe(
      false,
    );
  });

  it("keeps its own figure inside the spread of the equations", () => {
    const b = treeBiomass({ species: "Sonneratia apetala", dbh: 25, height: 14 });
    expect(b.spread[0]).toBeLessThanOrEqual(b.carbon);
    expect(b.spread[1]).toBeGreaterThanOrEqual(b.carbon);
  });
});

describe("per hectare", () => {
  it("scales a 10 m circle to a hectare", () => {
    const one = treeBiomass({ species: "Heritiera fomes", dbh: 20, height: 12 });
    const ha = perHectare([{ species: "Heritiera fomes", dbh: 20, height: 12 }], 10);
    expect(ha.carbon).toBeCloseTo((one.carbon * 10) / (Math.PI * 100), 10);
  });

  it("reproduces the paper's plantation tree and sapling carbon by region", () => {
    const file = data as unknown as {
      species: string[];
      plots: Record<string, [number, number, number][]>;
      saplings: Record<string, [number, number, number][]>;
    };
    const read = (rows: [number, number, number][] | undefined) =>
      (rows ?? []).map(([s, dbh, height]) => ({ species: file.species[s] ?? "", dbh, height }));
    const ids = new Set([...Object.keys(file.plots), ...Object.keys(file.saplings)]);
    const byRegion = new Map<string, { trees: number[]; saplings: number[] }>();
    for (const id of ids) {
      const p = plotBiomass(read(file.plots[id]), read(file.saplings[id]));
      const r = byRegion.get(id[0] ?? "") ?? { trees: [], saplings: [] };
      r.trees.push(p.trees.carbon);
      r.saplings.push(p.saplings.carbon);
      byRegion.set(id[0] ?? "", r);
    }
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    // Table 1 of the paper, Mg C per hectare: trees and saplings for East, Central and West.
    const paper = { E: [33.4, 17.9], C: [41.9, 10.9], W: [68.8, 8] } as const;
    for (const [region, [trees, saplings]] of Object.entries(paper)) {
      const got = byRegion.get(region);
      expect(Math.abs(mean(got?.trees ?? []) - trees) / trees).toBeLessThan(0.1);
      expect(Math.abs(mean(got?.saplings ?? []) - saplings) / saplings).toBeLessThan(0.15);
    }
    // Sundarbans reference saplings: 21.2 in Table 1. Their sheet names its columns like the
    // tree sheets, and they were missing until the import read both namings.
    const reference = byRegion.get("N")?.saplings ?? [];
    expect(reference).toHaveLength(45);
    expect(Math.abs(mean(reference) - 21.2) / 21.2).toBeLessThan(0.15);
  });
});
