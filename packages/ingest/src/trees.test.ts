import { describe, expect, it } from "vitest";
import { collectSaplings, collectTrees } from "./mangrove.js";
import { toTreeFile } from "./trees.js";

// Invented rows used only to test the shape. They are not survey data.
const rows = [
  { plot_id: "A", species_name: "Sp one", dbh: 10, height: 5 },
  { plot_id: "A", species_name: "Sp two", dbh: 20, height: 8 },
  { plot_id: "A", species_name: "Sp one", dbh: 12, height: null },
  { plot_id: "B", species_name: "Sp one", dbh: 7, height: 3 },
  { plot_id: "C", species_name: "Sp one", dbh: 9, height: 4 },
];

describe("collectTrees", () => {
  it("keeps measured trees of the listed subplots only", () => {
    const trees = collectTrees(rows, new Set(["A", "B"]));
    expect([...trees.keys()]).toEqual(["A", "B"]);
    expect(trees.get("A")).toHaveLength(2);
  });

  it("names a tree without a species Unknown", () => {
    const trees = collectTrees([{ plot_id: "A", dbh: 1, height: 1 }], new Set(["A"]));
    expect(trees.get("A")?.[0]?.species).toBe("Unknown");
  });
});

describe("toTreeFile", () => {
  it("indexes species and orders plots by id", () => {
    const file = toTreeFile(collectTrees(rows, new Set(["B", "A"])));
    expect(file.species).toEqual(["Sp one", "Sp two"]);
    expect(Object.keys(file.plots)).toEqual(["A", "B"]);
    expect(file.plots.A).toEqual([
      [0, 10, 5],
      [1, 20, 8],
    ]);
  });
});

describe("saplings", () => {
  it("reads the sapling sheet columns and shares the species list with trees", () => {
    const saplings = collectSaplings(
      [{ id: "A", species_name: "Sp three", dbh: 1.2, ht: 2.1 }],
      new Set(["A"]),
    );
    const file = toTreeFile(collectTrees(rows, new Set(["A"])), saplings);
    expect(file.species).toEqual(["Sp one", "Sp three", "Sp two"]);
    expect(file.saplings.A).toEqual([[1, 1.2, 2.1]]);
  });

  it("also reads a sapling sheet named like the tree sheets", () => {
    const saplings = collectSaplings(
      [{ plot_id: "A", species_name: "Sp one", dbh: 3.4, height: 2.6 }],
      new Set(["A"]),
    );
    expect(saplings.get("A")).toEqual([{ species: "Sp one", dbh: 3.4, height: 2.6 }]);
  });
});

describe("stem records", () => {
  it("keeps the sheet row and the field number of each stem", () => {
    const trees = collectTrees(
      [
        { plot_id: "A", species_name: "Sp one", dbh: 10, height: 5, "tree_no.": 1, __sheet_row: 2 },
        { plot_id: "A", species_name: "Sp one", dbh: 11, height: 6, __sheet_row: 3 },
      ],
      new Set(["A"]),
    );
    expect(trees.get("A")?.map((t) => t.record)).toEqual([
      { row: 2, fieldNo: 1 },
      { row: 3, fieldNo: null },
    ]);
    expect(toTreeFile(trees).plots.A).toEqual([
      [0, 10, 5, 2, 1],
      [0, 11, 6, 3, null],
    ]);
  });

  it("reads the sapling sheets' own field number columns", () => {
    const saplings = collectSaplings(
      [
        { id: "A", species_name: "Sp one", dbh: 1, ht: 2, "saplings_no.": 4, __sheet_row: 9 },
        {
          plot_id: "A",
          species_name: "Sp one",
          dbh: 1,
          height: 2,
          "sapling_no.": 5,
          __sheet_row: 7,
        },
      ],
      new Set(["A"]),
    );
    expect(saplings.get("A")?.map((t) => t.record?.fieldNo)).toEqual([4, 5]);
  });
});
