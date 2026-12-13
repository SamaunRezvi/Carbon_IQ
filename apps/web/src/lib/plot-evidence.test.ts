import { describe, expect, it } from "vitest";
import { evidenceCsv, plotEvidence } from "./plot-evidence";
import { plots } from "./plots";
import { STEM_RECORD_HEADER } from "./twin/evidence";

describe("plot evidence", () => {
  it("gathers a plot's stems and the files they come from", () => {
    const e = plotEvidence("WT5P1SP1");
    expect(e?.trees).toHaveLength(9);
    expect(e?.saplings).toHaveLength(13);
    expect(e?.files).toEqual([
      "plantations_trees_raw_data.xlsx",
      "plantations_saplings_raw_data.xlsx",
    ]);
    expect(plotEvidence("NT1P1SP1")?.files).toEqual([
      "reference_sites_trees_raw_data.xlsx",
      "reference_sites_saplings_raw_data.xlsx",
    ]);
    expect(plotEvidence("not a plot")).toBeNull();
  });

  it("writes one file for chosen plots, header once", () => {
    const lines = evidenceCsv(["WT5P1SP1", "not a plot", "NT1P1SP1"]).trimEnd().split("\n");
    expect(lines[0]).toBe(STEM_RECORD_HEADER.join(","));
    expect(lines.filter((l) => l.startsWith("plot,"))).toHaveLength(1);
    // 9 trees and 13 saplings, then 8 trees and 10 saplings.
    expect(lines).toHaveLength(1 + 22 + 18);
    expect(lines[1]).toContain("WT5P1SP1,T1,tree,Sonneratia apetala,37,24.8");
  });

  it("covers every stem of the data set when no plot is named", () => {
    const stems = plots.features.reduce((n, f) => {
      const e = plotEvidence(f.properties.id);
      return n + (e === null ? 0 : e.trees.length + e.saplings.length);
    }, 0);
    expect(evidenceCsv().trimEnd().split("\n")).toHaveLength(1 + stems);
  });
});
