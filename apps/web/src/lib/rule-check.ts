import {
  DomainError,
  issueUnit,
  proposeUnit,
  replay,
  validateUnit,
  verifyUnit,
  type Estimate,
  type UnitEvent,
} from "@carbon-iq/core";
import { report, type PlotEstimate } from "./estimates";

export interface RuleCheck {
  readonly title: string;
  readonly outcome: "accepted" | "refused";
  readonly detail: string;
}

/** The plot with the largest lower bound, so the example is a real and substantial one. */
export function examplePlot(): PlotEstimate {
  const best = report.plots.reduce((a, b) => (b.lower > a.lower ? b : a));
  return best;
}

// Stand-ins for a passed validation report and a field check, so the issue rule is reached.
const REPORT = "0".repeat(63) + "1";

function reviewed(first: UnitEvent): ReturnType<typeof replay> {
  const events = [first];
  events.push(validateUnit(replay(events), first.unitId, REPORT));
  events.push(
    verifyUnit(replay(events), {
      unitId: first.unitId,
      verifiedBy: "check-auditor",
      fieldCheckRef: "check",
    }),
  );
  return replay(events);
}

function attempt(title: string, run: () => string): RuleCheck {
  try {
    return { title, outcome: "accepted", detail: run() };
  } catch (error) {
    if (error instanceof DomainError) {
      return { title, outcome: "refused", detail: error.message };
    }
    throw error;
  }
}

/** Runs the real credit rules on a real plot's estimate. Nothing is stored. */
export function ruleChecks(): { plot: PlotEstimate; checks: RuleCheck[] } {
  const plot = examplePlot();
  const estimate: Estimate = {
    point: plot.point,
    lower: plot.lower,
    level: report.level,
    unit: "index",
  };
  const unitId = `check-${plot.id}`;
  const input = { unitId, plotId: plot.id, estimateRef: "estimates.json" };

  const proposed = proposeUnit(new Map(), { ...input, estimate });
  const states = reviewed(proposed);

  return {
    plot,
    checks: [
      attempt("Propose a unit from the estimate", () => {
        const quantity = proposed.type === "unit.proposed" ? proposed.quantity : 0;
        return `Quantity is the lower bound (${String(quantity)}), not the estimate (${String(plot.point)}).`;
      }),
      attempt("Issue that unit as a credit", () => {
        issueUnit(states, unitId, "no-consent-on-record", "check-registry");
        return "Issued.";
      }),
      attempt("Issue a simulated tCO2e unit with no consent on record (simulation)", () => {
        const simulated = proposeUnit(new Map(), {
          unitId: "SIM-CHECK",
          plotId: "SIM-PLOT",
          estimate: { point: 10, lower: 6, level: report.level, unit: "tCO2e" },
          estimateRef: "simulation",
        });
        issueUnit(reviewed(simulated), "SIM-CHECK", "", "check-registry");
        return "Issued.";
      }),
      attempt("Propose the same estimate at a confidence level of 0.8", () => {
        proposeUnit(new Map(), { ...input, estimate: { ...estimate, level: 0.8 } });
        return "Proposed.";
      }),
    ],
  };
}
