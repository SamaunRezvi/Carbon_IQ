import { describe, expect, it } from "vitest";
import { plots } from "./plots";
import { saplingsOf, sourceFile, treesOf } from "./trees";

describe("stem records", () => {
  it("names the published file of a plot's trees and saplings", () => {
    expect(sourceFile("ET1P1SP1", "tree")).toBe("plantations_trees_raw_data.xlsx");
    expect(sourceFile("NT1P1SP1", "sapling")).toBe("reference_sites_saplings_raw_data.xlsx");
  });

  it("traces each stem to its row and field number in the sheet", () => {
    // First data rows of the published files.
    expect(treesOf("ET1P1SP1")[0]).toEqual({
      species: "Sonneratia apetala",
      dbh: 32.5,
      height: 20.5,
      record: { file: "plantations_trees_raw_data.xlsx", row: 2, fieldNo: 1 },
    });
    expect(saplingsOf("NT1P1SP1")[0]?.record).toEqual({
      file: "reference_sites_saplings_raw_data.xlsx",
      row: 2,
      fieldNo: 1,
    });
  });

  it("gives every stem in the data set its own file and row", () => {
    const ids = plots.features.map((f) => f.properties.id);
    const stems = ids.flatMap((id) => [...treesOf(id), ...saplingsOf(id)]);
    const keys = stems.map((t) => (t.record ? `${t.record.file}#${String(t.record.row)}` : ""));
    expect(keys.every((k) => k !== "")).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
