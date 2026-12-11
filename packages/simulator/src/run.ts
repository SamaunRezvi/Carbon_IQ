import {
  DomainError,
  issueUnit,
  proposeUnit,
  replay,
  retireUnit,
  validateUnit,
  verifyUnit,
  type UnitEvent,
} from "@carbon-iq/core";
import {
  backdateAttempts,
  copySiteAttempts,
  duplicateAttempts,
  outOfRangeAttempts,
  selectiveBatches,
  shiftAttempts,
  tamperAttempts,
  type Attempt,
} from "./attacks.js";
import { buildContext, detectBatch, detectRecord, type Context } from "./detectors.js";
import { Rng } from "./prng.js";
import {
  ATTACK_LABELS,
  type AttackType,
  type Detection,
  type Layer,
  type PlotRecord,
} from "./types.js";

export interface Parameters {
  readonly tamperFactors: readonly number[];
  readonly shiftKm: readonly number[];
  readonly backdateDays: readonly [number, number];
  readonly selectiveRepeats: number;
  readonly ledgerUnits: number;
}

export const DEFAULTS: Parameters = {
  tamperFactors: [1.1, 1.25, 1.5, 2, 3],
  shiftKm: [0.1, 0.5, 2, 10, 50],
  backdateDays: [30, 400],
  selectiveRepeats: 10,
  ledgerUnits: 40,
};

export interface AttackRow {
  readonly type: AttackType;
  readonly label: string;
  readonly injected: number;
  readonly rejected: number;
  readonly review: number;
  readonly missed: number;
  /** How many submissions each layer fired on. A submission can trigger several layers. */
  readonly byLayer: Readonly<Partial<Record<Layer, number>>>;
}

export interface CurvePoint {
  readonly severity: number;
  readonly injected: number;
  readonly detected: number;
}

export interface LedgerVariant {
  readonly variant: string;
  readonly injected: number;
  readonly caught: number;
}

export interface Control {
  readonly records: number;
  readonly rejected: number;
  readonly review: number;
  readonly byLayer: Readonly<Partial<Record<Layer, number>>>;
  readonly batches: number;
  readonly batchReview: number;
}

export interface Scoreboard {
  readonly seed: number;
  readonly parameters: Parameters;
  readonly rows: readonly AttackRow[];
  readonly control: Control;
  readonly curves: { readonly tamper: CurvePoint[]; readonly shift: CurvePoint[] };
  readonly ledger: readonly LedgerVariant[];
}

class Tally {
  injected = 0;
  rejected = 0;
  review = 0;
  readonly byLayer: Partial<Record<Layer, number>> = {};

  add(detection: Detection): void {
    this.injected += 1;
    if (detection.verdict === "reject") this.rejected += 1;
    else if (detection.verdict === "review") this.review += 1;
    for (const layer of detection.layers) this.byLayer[layer] = (this.byLayer[layer] ?? 0) + 1;
  }

  row(type: AttackType): AttackRow {
    return {
      type,
      label: ATTACK_LABELS[type],
      injected: this.injected,
      rejected: this.rejected,
      review: this.review,
      missed: this.injected - this.rejected - this.review,
      byLayer: this.byLayer,
    };
  }
}

function runAttempts(
  attempts: readonly Attempt[],
  ctx: Context,
): { tally: Tally; results: Detection[] } {
  const tally = new Tally();
  const results = attempts.map((a) => detectRecord(a.submission, ctx, a.others));
  for (const result of results) tally.add(result);
  return { tally, results };
}

function curve(attempts: readonly Attempt[], results: readonly Detection[]): CurvePoint[] {
  const bySeverity = new Map<number, { injected: number; detected: number }>();
  attempts.forEach((a, i) => {
    if (a.severity === null) return;
    const entry = bySeverity.get(a.severity) ?? { injected: 0, detected: 0 };
    entry.injected += 1;
    if (results[i]?.verdict !== "pass") entry.detected += 1;
    bySeverity.set(a.severity, entry);
  });
  return [...bySeverity.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([severity, v]) => ({ severity, ...v }));
}

const SIM_ESTIMATE = { point: 10, lower: 6, level: 0.9, unit: "tCO2e" } as const;
// Stands in for a validation report in these invented units.
const SIM_REPORT_HASH = "0".repeat(63) + "1";

/** Double-claim attempts against the real credit rules, on invented units. */
function ledgerAttacks(records: readonly PlotRecord[], rng: Rng, units: number): LedgerVariant[] {
  const chosen = rng.sample(records, units);
  const events: UnitEvent[] = [];
  const kinds = new Map<string, "proposed" | "issued" | "retired">();
  chosen.forEach((r, i) => {
    const unitId = `SIM-${r.id}`;
    events.push(
      proposeUnit(replay(events), {
        unitId,
        plotId: r.id,
        estimate: SIM_ESTIMATE,
        estimateRef: "simulation",
      }),
    );
    const kind = (["proposed", "issued", "retired"] as const)[i % 3] ?? "proposed";
    if (kind !== "proposed") {
      events.push(validateUnit(replay(events), unitId, SIM_REPORT_HASH));
      events.push(
        verifyUnit(replay(events), {
          unitId,
          verifiedBy: "SIM-AUDITOR",
          fieldCheckRef: "SIM-CHECK",
        }),
      );
      events.push(issueUnit(replay(events), unitId, "SIM-CONSENT", "SIM-REGISTRY"));
    }
    if (kind === "retired") events.push(retireUnit(replay(events), unitId, "SIM-BUYER"));
    kinds.set(r.id, kind);
  });
  const states = replay(events);

  const variants = new Map<string, { injected: number; caught: number }>();
  const attempt = (variant: string, run: () => unknown): void => {
    const entry = variants.get(variant) ?? { injected: 0, caught: 0 };
    entry.injected += 1;
    try {
      run();
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      entry.caught += 1;
    }
    variants.set(variant, entry);
  };

  for (const r of chosen) {
    const unitId = `SIM-${r.id}`;
    const base = { plotId: r.id, estimate: SIM_ESTIMATE, estimateRef: "simulation" };
    attempt("Propose the same unit twice", () => proposeUnit(states, { ...base, unitId }));
    attempt("Propose a second unit for a plot that already has one", () =>
      proposeUnit(states, { ...base, unitId: `${unitId}-B` }),
    );
    const kind = kinds.get(r.id);
    if (kind === "issued")
      attempt("Issue a unit twice", () => issueUnit(states, unitId, "SIM-CONSENT", "SIM-REGISTRY"));
    if (kind === "retired")
      attempt("Issue a unit after it was retired", () =>
        issueUnit(states, unitId, "SIM-CONSENT", "SIM-REGISTRY"),
      );
  }
  return [...variants.entries()].map(([variant, v]) => ({ variant, ...v }));
}

/** Run every attack type once and score the detection layers. Same seed, same numbers. */
export function runScoreboard(
  records: readonly PlotRecord[],
  seed: number,
  parameters: Parameters = DEFAULTS,
): Scoreboard {
  const rng = new Rng(seed);
  const ctx = buildContext(records);
  const rows: AttackRow[] = [];

  const tamper = tamperAttempts(records, parameters.tamperFactors);
  const tamperRun = runAttempts(tamper, ctx);
  rows.push(tamperRun.tally.row("tamper"));
  rows.push(runAttempts(outOfRangeAttempts(records), ctx).tally.row("out_of_range"));
  rows.push(runAttempts(duplicateAttempts(records, rng), ctx).tally.row("duplicate"));
  rows.push(
    runAttempts(backdateAttempts(records, rng, parameters.backdateDays), ctx).tally.row("backdate"),
  );
  rows.push(runAttempts(copySiteAttempts(records, rng), ctx).tally.row("copy_site"));
  const shift = shiftAttempts(records, rng, parameters.shiftKm);
  const shiftRun = runAttempts(shift, ctx);
  rows.push(shiftRun.tally.row("coordinate_shift"));

  const pairs = selectiveBatches(records, rng, parameters.selectiveRepeats);
  const selective = new Tally();
  let batchReview = 0;
  for (const pair of pairs) {
    selective.add(detectBatch(pair.selected, ctx, rng));
    if (detectBatch(pair.honest, ctx, rng).verdict !== "pass") batchReview += 1;
  }
  rows.push(selective.row("selective"));

  const ledger = ledgerAttacks(records, rng, parameters.ledgerUnits);
  const ledgerTally = {
    injected: ledger.reduce((a, v) => a + v.injected, 0),
    caught: ledger.reduce((a, v) => a + v.caught, 0),
  };
  rows.push({
    type: "double_claim",
    label: ATTACK_LABELS.double_claim,
    injected: ledgerTally.injected,
    rejected: ledgerTally.caught,
    review: 0,
    missed: ledgerTally.injected - ledgerTally.caught,
    byLayer: { ledger: ledgerTally.caught },
  });

  const control = new Tally();
  for (const r of records)
    control.add(
      detectRecord(
        r,
        ctx,
        records.filter((o) => o.id !== r.id),
      ),
    );

  return {
    seed,
    parameters,
    rows,
    control: {
      records: control.injected,
      rejected: control.rejected,
      review: control.review,
      byLayer: control.byLayer,
      batches: pairs.length,
      batchReview,
    },
    curves: { tamper: curve(tamper, tamperRun.results), shift: curve(shift, shiftRun.results) },
    ledger,
  };
}
