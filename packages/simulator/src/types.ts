export const POSITIONS = ["Landward", "Middle", "Seaside"] as const;

/** One surveyed plot as submitted. `point` is the stored leave-one-site-out prediction for it. */
export interface PlotRecord {
  readonly id: string;
  readonly site: string;
  readonly lat: number;
  readonly lon: number;
  readonly age: number;
  readonly position: string;
  readonly observed: number;
  readonly point: number;
  /** ISO date, YYYY-MM-DD. */
  readonly surveyedAt: string;
}

export type Layer =
  "schema" | "duplicate" | "window" | "model" | "learned" | "spatial" | "batch" | "ledger";
export type Verdict = "pass" | "review" | "reject";

/**
 * Layers that refuse a submission outright. The others send it to a human reviewer. A near
 * duplicate is only reviewed, because genuine neighbouring subplots can sit almost on top of
 * each other.
 */
export const REJECTING: ReadonlySet<Layer> = new Set(["schema", "window", "ledger"]);

export interface Detection {
  readonly verdict: Verdict;
  readonly layers: readonly Layer[];
}

export type AttackType =
  | "tamper"
  | "out_of_range"
  | "duplicate"
  | "backdate"
  | "copy_site"
  | "coordinate_shift"
  | "selective"
  | "double_claim";

export const ATTACK_LABELS: Readonly<Record<AttackType, string>> = {
  tamper: "Value tampering",
  out_of_range: "Out-of-range values",
  duplicate: "Duplicate submission",
  backdate: "Backdating",
  copy_site: "Copy across sites",
  coordinate_shift: "Coordinate shift",
  selective: "Selective reporting",
  double_claim: "Double claim",
};
