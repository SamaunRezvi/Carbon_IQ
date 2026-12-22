import { describe, expect, it } from "vitest";
import { AGE_RANGE } from "./growth";
import { forecastPlot, HORIZONS, siteForecasts } from "./forecast";

describe("forecast", () => {
  it("starts from the measured value and rises with age", () => {
    const f = forecastPlot("CT1P1SP1", 12, 100);
    expect(f?.tonnes[0]).toBeCloseTo(100, 6);
    expect(f?.tonnes[1] ?? 0).toBeGreaterThan(100);
    expect(f?.tonnes.length).toBe(HORIZONS.length);
  });

  it("stops growing where the paper curve stops", () => {
    const f = forecastPlot("WT1P1SP1", AGE_RANGE[1], 100);
    expect(f?.tonnes[3]).toBeCloseTo(100, 6);
    expect(f?.capped[3]).toBe(true);
  });

  it("has no forecast for the Sundarbans reference plots", () => {
    expect(forecastPlot("NT5P1SP1", 20, 100)).toBeNull();
  });

  it("covers every site that may offer plots", () => {
    const sites = siteForecasts();
    expect(sites.length).toBeGreaterThan(0);
    for (const s of sites) expect(s.mean[0]).toBeGreaterThan(0);
  });
});
