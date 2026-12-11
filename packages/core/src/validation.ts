import { canonicalize, type Json } from "./canonical.js";
import { MIN_CONFIDENCE_LEVEL, type QuantityUnit } from "./credits.js";
import { sha256Hex } from "./hash.js";

/** Bound coverage a site needs before its plots can be validated without field checks. */
export const SITE_COVERAGE_TARGET = 0.9;

export interface ValidationFacts {
  readonly unitCode: string;
  readonly plotCode: string;
  readonly site: string;
  readonly source: {
    readonly title: string;
    readonly licence: string;
    readonly url: string;
  } | null;
  readonly estimate: { readonly point: number; readonly lower: number; readonly level: number };
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
  /** Lower bound in the unit's own unit after any carbon conversion. */
  readonly expectedQuantity: number;
  readonly methodCitation: string | null;
  readonly siteCoverage: number | null;
  /** True once an auditor recalibrated the site from measured plots. */
  readonly siteRecalibrated: boolean;
  readonly openCriticalAlerts: number;
  readonly consentStatus: "granted" | "pending" | "withdrawn" | "none";
  readonly generatedAt: string;
}

export interface Check {
  readonly id: string;
  readonly title: string;
  readonly passed: boolean;
  readonly blocking: boolean;
  readonly detail: string;
}

export interface ValidationReport {
  readonly unitCode: string;
  readonly generatedAt: string;
  readonly passed: boolean;
  readonly checks: readonly Check[];
}

const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

/**
 * The automatic validation report written when a unit is proposed. Blocking checks decide
 * whether it passes; the rest are recorded for the auditor. Pure: same facts, same report.
 */
export function buildValidationReport(f: ValidationFacts): ValidationReport {
  const checks: Check[] = [
    {
      id: "provenance",
      title: "Plot comes from a cited, licensed dataset",
      passed: f.source !== null,
      blocking: true,
      detail:
        f.source === null
          ? "No source is recorded for this plot."
          : `${f.source.title} (${f.source.licence}).`,
    },
    {
      id: "level",
      title: `Bound is at a confidence level of at least ${String(MIN_CONFIDENCE_LEVEL)}`,
      passed: f.estimate.level >= MIN_CONFIDENCE_LEVEL,
      blocking: true,
      detail: `Level ${String(f.estimate.level)}.`,
    },
    {
      id: "bound",
      title: "Lower bound sits between zero and the estimate",
      passed: f.estimate.lower > 0 && f.estimate.lower <= f.estimate.point,
      blocking: true,
      detail: `Estimate ${f.estimate.point.toFixed(1)}, lower bound ${f.estimate.lower.toFixed(1)}.`,
    },
    {
      id: "quantity",
      title: "Quantity equals the lower bound, never the estimate",
      passed: close(f.quantity, f.expectedQuantity),
      blocking: true,
      detail: `Unit holds ${f.quantity.toFixed(3)} ${f.quantityUnit}, expected ${f.expectedQuantity.toFixed(3)}.`,
    },
    {
      id: "site",
      title: `Site bound held for at least ${String(SITE_COVERAGE_TARGET * 100)}% of plots, or the site was recalibrated`,
      passed: f.siteRecalibrated || (f.siteCoverage ?? 0) >= SITE_COVERAGE_TARGET,
      blocking: true,
      detail: f.siteRecalibrated
        ? "An auditor recalibrated this site from measured plots."
        : `Held for ${f.siteCoverage === null ? "no" : `${(f.siteCoverage * 100).toFixed(1)}% of`} plots when ${f.site} was left out of the model.`,
    },
    {
      id: "alerts",
      title: "No open critical alert on the plot's devices",
      passed: f.openCriticalAlerts === 0,
      blocking: true,
      detail: `${String(f.openCriticalAlerts)} open critical alerts.`,
    },
    {
      id: "carbon",
      title: "Quantity is in tCO2e from a loaded, cited method",
      passed: f.quantityUnit === "tCO2e" && f.methodCitation !== null,
      blocking: false,
      detail:
        f.quantityUnit === "tCO2e" && f.methodCitation !== null
          ? f.methodCitation
          : "The unit is a stand index. It can be reviewed but not issued until a carbon method is loaded.",
    },
    {
      id: "consent",
      title: "Consent of everyone with a claim to the land is recorded",
      passed: f.consentStatus === "granted",
      blocking: false,
      detail: `Consent status: ${f.consentStatus}. Needed before issue, not before review.`,
    },
  ];
  return {
    unitCode: f.unitCode,
    generatedAt: f.generatedAt,
    passed: checks.every((c) => c.passed || !c.blocking),
    checks,
  };
}

export const reportHash = (report: ValidationReport): string =>
  sha256Hex(canonicalize(report as unknown as Json));
