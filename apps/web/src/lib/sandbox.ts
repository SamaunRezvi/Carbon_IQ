import {
  appendEntry,
  issueUnit,
  merkleRoot,
  proposeUnit,
  rejectUnit,
  replay,
  retireUnit,
  validateUnit,
  verifyChain,
  verifyUnit,
  type ChainVerification,
  type Json,
  type LedgerEntry,
  type UnitEvent,
} from "@carbon-iq/core";

// Everything here is invented to demonstrate the ledger. None of it is data about real plots.
const SOURCE = "simulation";
// Digest of an invented validation report.
const SIM_REPORT = "0".repeat(63) + "1";

function buildEvents(): UnitEvent[] {
  const events: UnitEvent[] = [];
  const add = (event: UnitEvent): void => {
    events.push(event);
  };
  const states = () => replay(events);

  add(
    proposeUnit(states(), {
      unitId: "SIM-1",
      plotId: "SIM-PLOT-A",
      estimate: { point: 24, lower: 12.5, level: 0.9, unit: "tCO2e" },
      estimateRef: SOURCE,
    }),
  );
  add(
    proposeUnit(states(), {
      unitId: "SIM-2",
      plotId: "SIM-PLOT-B",
      estimate: { point: 15, lower: 8, level: 0.9, unit: "tCO2e" },
      estimateRef: SOURCE,
    }),
  );
  add(validateUnit(states(), "SIM-1", SIM_REPORT));
  add(
    verifyUnit(states(), {
      unitId: "SIM-1",
      verifiedBy: "SIM-AUDITOR",
      fieldCheckRef: "SIM-CHECK-1",
    }),
  );
  add(issueUnit(states(), "SIM-1", "SIM-CONSENT-1", "SIM-REGISTRY"));
  add(retireUnit(states(), "SIM-1", "SIM-BUYER"));
  add(rejectUnit(states(), "SIM-2", "simulation: evidence incomplete"));
  return events;
}

export interface Sandbox {
  readonly entries: readonly LedgerEntry[];
  readonly root: string;
  readonly verification: ChainVerification;
  /** Index of the entry altered for the demonstration, or null when none was. */
  readonly tampered: number | null;
}

/** A small ledger. When `tamper` names an entry, its content is altered after it was hashed. */
export function sandbox(tamper: number | null): Sandbox {
  let chain: LedgerEntry[] = [];
  for (const event of buildEvents()) {
    chain = [...chain, appendEntry(chain, event)];
  }
  const root = merkleRoot(chain.map((e) => e.hash));
  const target = tamper !== null && tamper >= 0 && tamper < chain.length ? tamper : null;
  const shown = chain.map((entry) =>
    entry.index === target
      ? { ...entry, payload: { ...(entry.payload as Record<string, Json>), edited: true } }
      : entry,
  );
  return { entries: shown, root, verification: verifyChain(shown), tampered: target };
}
