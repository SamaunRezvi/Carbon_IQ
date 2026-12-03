import { describe, expect, it } from "vitest";
import { aggregateSubplots, rowsToObjects } from "./mangrove.js";

// Invented rows used only to test the arithmetic. They are not survey data.
const base = { site: "Test site", division: "Test division", plot_position: "Middle" };

describe("rowsToObjects", () => {
  it("maps cells to header names", () => {
    expect(
      rowsToObjects([
        ["a", " b "],
        [1, 2],
      ]),
    ).toEqual([{ a: 1, b: 2 }]);
  });
  it("returns nothing for an empty sheet", () => {
    expect(rowsToObjects([])).toEqual([]);
  });
});

describe("aggregateSubplots", () => {
  it("sums DBH squared times height per subplot", () => {
    const rows = [
      { ...base, plot_id: "A", lat: 22, long: 90, age: 10, dbh: 10, height: 5 },
      { ...base, plot_id: "A", lat: 22, long: 90, age: 10, dbh: 20, height: 2 },
      { ...base, plot_id: "B", lat: 23, long: 91, age: "Unknown", dbh: 1, height: 1 },
    ];
    const [a, b] = aggregateSubplots(rows, "plantation");
    expect(a).toMatchObject({ externalId: "A", treeCount: 2, structureIndex: 100 * 5 + 400 * 2 });
    expect(a?.age).toBe(10);
    expect(b).toMatchObject({ externalId: "B", age: null, stand: "plantation" });
  });

  it("skips trees with a missing measurement and subplots with no coordinates", () => {
    const rows = [
      { ...base, plot_id: "A", lat: 22, long: 90, dbh: 10, height: null },
      { ...base, plot_id: "B", lat: null, long: 90, dbh: 10, height: 5 },
      { ...base, plot_id: "C", lat: 22, long: 90, dbh: 10, height: 5 },
    ];
    expect(aggregateSubplots(rows, "reference").map((s) => s.externalId)).toEqual(["C"]);
  });

  it("reads the survey date when the sheet has one", () => {
    const rows = [
      {
        ...base,
        plot_id: "A",
        lat: 1,
        long: 2,
        dbh: 1,
        height: 1,
        date: new Date("2020-01-30T00:00:00Z"),
      },
    ];
    expect(aggregateSubplots(rows, "plantation")[0]?.measuredAt).toBe("2020-01-30");
  });
});
