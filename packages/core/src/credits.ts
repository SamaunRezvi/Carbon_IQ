import type { Json, JsonObject } from "./canonical.js";
import { DomainError } from "./errors.js";

/** Lowest confidence level at which a lower bound may be credited. */
export const MIN_CONFIDENCE_LEVEL = 0.9;

export type QuantityUnit = "tCO2e" | "index";
export type UnitStatus =
  "proposed" | "validated" | "verified" | "issued" | "authorized" | "retired" | "rejected";

export interface Estimate {
  readonly point: number;
  readonly lower: number;
  readonly level: number;
  readonly unit: QuantityUnit;
}

export type UnitEvent =
  | {
      readonly type: "unit.proposed";
      readonly unitId: string;
      readonly plotId: string;
      readonly quantity: number;
      readonly quantityUnit: QuantityUnit;
      readonly level: number;
      readonly estimateRef: string;
    }
  | { readonly type: "unit.validated"; readonly unitId: string; readonly reportHash: string }
  | {
      readonly type: "unit.verified";
      readonly unitId: string;
      readonly verifiedBy: string;
      readonly fieldCheckRef: string;
    }
  | {
      readonly type: "unit.issued";
      readonly unitId: string;
      readonly consentRef: string;
      readonly issuedBy: string;
    }
  | {
      readonly type: "unit.authorized";
      readonly unitId: string;
      readonly letterRef: string;
      readonly correspondingAdjustment: string;
    }
  | { readonly type: "unit.retired"; readonly unitId: string; readonly beneficiary: string }
  | { readonly type: "unit.rejected"; readonly unitId: string; readonly reason: string };

export interface UnitRecord {
  readonly unitId: string;
  readonly plotId: string;
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
  readonly status: UnitStatus;
  /** Who verified the unit in the field. That person may not issue it. */
  readonly verifiedBy: string | null;
}

export type UnitStates = ReadonlyMap<string, UnitRecord>;

// Validation is automatic, verification is a field check by an auditor, issue needs consent,
// and authorization for an Article 6 transfer is optional before retirement.
const NEXT: Readonly<Record<UnitStatus, readonly UnitStatus[]>> = {
  proposed: ["validated", "rejected"],
  validated: ["verified", "rejected"],
  verified: ["issued", "rejected"],
  issued: ["authorized", "retired"],
  authorized: ["retired"],
  retired: [],
  rejected: [],
};

function requireText(value: string, name: string): void {
  if (value.trim() === "") throw new DomainError("INVALID_INPUT", `${name} must not be empty.`);
}

function requireUnit(states: UnitStates, unitId: string): UnitRecord {
  const record = states.get(unitId);
  if (!record) throw new DomainError("UNKNOWN_UNIT", `Unit ${unitId} does not exist.`);
  return record;
}

/** A plot may hold one unit at a time. Only a rejected unit frees it, so a plot is never credited twice. */
function requireFreePlot(states: UnitStates, plotId: string): void {
  for (const record of states.values()) {
    if (record.plotId === plotId && record.status !== "rejected") {
      throw new DomainError(
        "PLOT_ALREADY_CREDITED",
        `Plot ${plotId} already has unit ${record.unitId}.`,
      );
    }
  }
}

function requireTransition(record: UnitRecord, to: UnitStatus): void {
  if (!NEXT[record.status].includes(to)) {
    throw new DomainError("INVALID_TRANSITION", `A ${record.status} unit cannot become ${to}.`);
  }
}

/**
 * Proposes a unit from an estimate. The quantity is the lower bound. The point estimate is never
 * credited, and a bound below the minimum confidence level is refused.
 */
export function proposeUnit(
  states: UnitStates,
  input: {
    readonly unitId: string;
    readonly plotId: string;
    readonly estimate: Estimate;
    readonly estimateRef: string;
  },
): UnitEvent {
  const { unitId, plotId, estimate, estimateRef } = input;
  requireText(unitId, "unitId");
  requireText(plotId, "plotId");
  requireText(estimateRef, "estimateRef");
  if (states.has(unitId)) throw new DomainError("DUPLICATE_UNIT", `Unit ${unitId} already exists.`);
  requireFreePlot(states, plotId);
  const { point, lower, level } = estimate;
  if (![point, lower, level].every(Number.isFinite) || lower < 0 || lower > point) {
    throw new DomainError("INVALID_INPUT", "Estimate must be finite with 0 <= lower <= point.");
  }
  if (!(level > 0 && level < 1)) {
    throw new DomainError("INVALID_INPUT", "Confidence level must be between 0 and 1.");
  }
  if (level < MIN_CONFIDENCE_LEVEL) {
    throw new DomainError(
      "LEVEL_TOO_LOW",
      `Level ${String(level)} is below ${String(MIN_CONFIDENCE_LEVEL)}.`,
    );
  }
  if (lower === 0)
    throw new DomainError("INVALID_INPUT", "The lower bound leaves nothing to credit.");
  return {
    type: "unit.proposed",
    unitId,
    plotId,
    quantity: lower,
    quantityUnit: estimate.unit,
    level,
    estimateRef,
  };
}

/** Records that the automatic validation report passed. Its hash goes into the ledger. */
export function validateUnit(states: UnitStates, unitId: string, reportHash: string): UnitEvent {
  const record = requireUnit(states, unitId);
  requireTransition(record, "validated");
  if (!/^[0-9a-f]{64}$/.test(reportHash)) {
    throw new DomainError("INVALID_INPUT", "The report hash must be a SHA-256 hex digest.");
  }
  return { type: "unit.validated", unitId, reportHash };
}

/** Records the auditor's field check of the plot behind a validated unit. */
export function verifyUnit(
  states: UnitStates,
  input: { readonly unitId: string; readonly verifiedBy: string; readonly fieldCheckRef: string },
): UnitEvent {
  const record = requireUnit(states, input.unitId);
  requireTransition(record, "verified");
  requireText(input.verifiedBy, "verifiedBy");
  requireText(input.fieldCheckRef, "fieldCheckRef");
  return { type: "unit.verified", ...input };
}

/**
 * Issues a verified unit. Only carbon units may be issued, consent must be on record, and the
 * person who verified the unit cannot be the one who issues it.
 */
export function issueUnit(
  states: UnitStates,
  unitId: string,
  consentRef: string,
  issuedBy: string,
): UnitEvent {
  const record = requireUnit(states, unitId);
  requireTransition(record, "issued");
  if (record.quantityUnit !== "tCO2e") {
    throw new DomainError("NOT_CARBON_UNIT", "Only units measured in tCO2e can be issued.");
  }
  if (consentRef.trim() === "") {
    throw new DomainError("MISSING_CONSENT", "A consent record is required to issue a unit.");
  }
  requireText(issuedBy, "issuedBy");
  if (record.verifiedBy === issuedBy) {
    throw new DomainError("SAME_PERSON", "The person who verified a unit cannot issue it.");
  }
  return { type: "unit.issued", unitId, consentRef, issuedBy };
}

/** Records the national authorization of an issued unit for transfer under Article 6. */
export function authorizeUnit(
  states: UnitStates,
  input: {
    readonly unitId: string;
    readonly letterRef: string;
    readonly correspondingAdjustment: string;
  },
): UnitEvent {
  const record = requireUnit(states, input.unitId);
  requireTransition(record, "authorized");
  requireText(input.letterRef, "letterRef");
  requireText(input.correspondingAdjustment, "correspondingAdjustment");
  return { type: "unit.authorized", ...input };
}

export function retireUnit(states: UnitStates, unitId: string, beneficiary: string): UnitEvent {
  const record = requireUnit(states, unitId);
  requireTransition(record, "retired");
  requireText(beneficiary, "beneficiary");
  return { type: "unit.retired", unitId, beneficiary };
}

export function rejectUnit(states: UnitStates, unitId: string, reason: string): UnitEvent {
  const record = requireUnit(states, unitId);
  requireTransition(record, "rejected");
  requireText(reason, "reason");
  return { type: "unit.rejected", unitId, reason };
}

const STATUS_AFTER: Readonly<Record<Exclude<UnitEvent["type"], "unit.proposed">, UnitStatus>> = {
  "unit.validated": "validated",
  "unit.verified": "verified",
  "unit.issued": "issued",
  "unit.authorized": "authorized",
  "unit.retired": "retired",
  "unit.rejected": "rejected",
};

function applyInPlace(states: Map<string, UnitRecord>, event: UnitEvent): void {
  if (event.type === "unit.proposed") {
    if (states.has(event.unitId)) {
      throw new DomainError("DUPLICATE_UNIT", `Unit ${event.unitId} is proposed twice.`);
    }
    requireFreePlot(states, event.plotId);
    states.set(event.unitId, {
      unitId: event.unitId,
      plotId: event.plotId,
      quantity: event.quantity,
      quantityUnit: event.quantityUnit,
      status: "proposed",
      verifiedBy: null,
    });
    return;
  }
  const record = requireUnit(states, event.unitId);
  const to = STATUS_AFTER[event.type];
  requireTransition(record, to);
  if (event.type === "unit.issued" && record.verifiedBy === event.issuedBy) {
    throw new DomainError("SAME_PERSON", "The person who verified a unit cannot issue it.");
  }
  states.set(event.unitId, {
    ...record,
    status: to,
    verifiedBy: event.type === "unit.verified" ? event.verifiedBy : record.verifiedBy,
  });
}

/** Rebuilds the state of every unit from its events, in ledger order. */
export function replay(events: Iterable<UnitEvent>): UnitStates {
  const states = new Map<string, UnitRecord>();
  for (const event of events) applyInPlace(states, event);
  return states;
}

function field(record: JsonObject, key: string): Json {
  const value = record[key];
  if (value === undefined) throw new DomainError("INVALID_INPUT", `Missing field ${key}.`);
  return value;
}

function text(record: JsonObject, key: string): string {
  const value = field(record, key);
  if (typeof value !== "string") throw new DomainError("INVALID_INPUT", `${key} must be text.`);
  return value;
}

function number(record: JsonObject, key: string): number {
  const value = field(record, key);
  if (typeof value !== "number") throw new DomainError("INVALID_INPUT", `${key} must be a number.`);
  return value;
}

/** Reads a ledger payload back into a typed event. Anything unexpected is refused. */
export function parseUnitEvent(payload: Json): UnitEvent {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    throw new DomainError("INVALID_INPUT", "Payload must be an object.");
  }
  const record = payload as JsonObject;
  const type = text(record, "type");
  const unitId = text(record, "unitId");
  switch (type) {
    case "unit.proposed": {
      const quantityUnit = text(record, "quantityUnit");
      if (quantityUnit !== "tCO2e" && quantityUnit !== "index") {
        throw new DomainError("INVALID_INPUT", "Unknown quantity unit.");
      }
      return {
        type,
        unitId,
        plotId: text(record, "plotId"),
        quantity: number(record, "quantity"),
        quantityUnit,
        level: number(record, "level"),
        estimateRef: text(record, "estimateRef"),
      };
    }
    case "unit.validated":
      return { type, unitId, reportHash: text(record, "reportHash") };
    case "unit.verified":
      return {
        type,
        unitId,
        verifiedBy: text(record, "verifiedBy"),
        fieldCheckRef: text(record, "fieldCheckRef"),
      };
    case "unit.issued":
      return {
        type,
        unitId,
        consentRef: text(record, "consentRef"),
        issuedBy: text(record, "issuedBy"),
      };
    case "unit.authorized":
      return {
        type,
        unitId,
        letterRef: text(record, "letterRef"),
        correspondingAdjustment: text(record, "correspondingAdjustment"),
      };
    case "unit.retired":
      return { type, unitId, beneficiary: text(record, "beneficiary") };
    case "unit.rejected":
      return { type, unitId, reason: text(record, "reason") };
    default:
      throw new DomainError("INVALID_INPUT", `Unknown event type ${type}.`);
  }
}
