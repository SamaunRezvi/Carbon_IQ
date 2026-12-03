import { describe, expect, it } from "vitest";
import { toGeoJson } from "./geojson.js";
import type { Subplot } from "./mangrove.js";

// Invented subplots used only to test the conversion. They are not survey data.
const make = (externalId: string, site: string): Subplot => ({
  externalId,
  stand: "plantation",
  site,
  region: "Test division",
  position: null,
  lat: 22.123456789,
  lon: 90.987654321,
  age: null,
  measuredAt: null,
  treeCount: 4,
  structureIndex: 1234.56,
});

const source = {
  title: "t",
  attribution: "a",
  licence: "l",
  url: "u",
  version: "v",
  retrievedAt: "2026-01-01",
  excluded: 0,
};

describe("toGeoJson", () => {
  it("orders by site then id and puts longitude first", () => {
    const out = toGeoJson([make("B", "Z site"), make("A", "Z site"), make("C", "A site")], source);
    expect(out.features.map((f) => f.properties.id)).toEqual(["C", "A", "B"]);
    expect(out.features[0]?.geometry.coordinates).toEqual([90.987654, 22.123457]);
  });
  it("carries the source record", () => {
    expect(toGeoJson([], source).source).toEqual(source);
  });
  it("keeps the survey date", () => {
    const dated = { ...make("A", "S"), measuredAt: "2020-01-30" };
    expect(toGeoJson([dated], source).features[0]?.properties.surveyedAt).toBe("2020-01-30");
  });
  it("rounds the index to one decimal", () => {
    expect(toGeoJson([make("A", "S")], source).features[0]?.properties.structureIndex).toBe(1234.6);
  });
});
