import { describe, expect, it } from "vitest";
import { buildValidationReport, reportHash, type ValidationFacts } from "./validation.js";

const facts: ValidationFacts = {
  unitCode: "C671-S-000001",
  plotCode: "WT5P1SP1",
  site: "Borguna East",
  source: { title: "Vegetation and soil data", licence: "CC BY 4.0", url: "https://doi.org/x" },
  estimate: { point: 100, lower: 60, level: 0.9 },
  quantity: 60,
  quantityUnit: "index",
  expectedQuantity: 60,
  methodCitation: null,
  siteCoverage: 1,
  siteRecalibrated: false,
  openCriticalAlerts: 0,
  consentStatus: "none",
  generatedAt: "2026-12-11T06:00:00.000Z",
};

describe("validation report", () => {
  it("passes a sound index unit but records that it cannot be issued yet", () => {
    const report = buildValidationReport(facts);
    expect(report.passed).toBe(true);
    expect(report.checks.find((c) => c.id === "carbon")?.passed).toBe(false);
  });

  it("fails when the quantity is not the lower bound", () => {
    expect(buildValidationReport({ ...facts, quantity: 100 }).passed).toBe(false);
  });

  it("fails a weak site until it is recalibrated", () => {
    expect(buildValidationReport({ ...facts, siteCoverage: 0.7 }).passed).toBe(false);
    expect(
      buildValidationReport({ ...facts, siteCoverage: 0.7, siteRecalibrated: true }).passed,
    ).toBe(true);
  });

  it("fails with an open critical alert", () => {
    expect(buildValidationReport({ ...facts, openCriticalAlerts: 1 }).passed).toBe(false);
  });

  it("hashes the same facts to the same digest", () => {
    expect(reportHash(buildValidationReport(facts))).toBe(reportHash(buildValidationReport(facts)));
    expect(reportHash(buildValidationReport(facts))).not.toBe(
      reportHash(buildValidationReport({ ...facts, generatedAt: "2026-12-12T00:00:00.000Z" })),
    );
  });
});
