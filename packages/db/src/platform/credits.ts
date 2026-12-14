import {
  DomainError,
  authorizeUnit as authorizeEvent,
  buildValidationReport,
  issueUnit as issueEvent,
  proposeUnit as proposeEvent,
  rejectUnit as rejectEvent,
  reportHash,
  retireUnit as retireEvent,
  sha256Hex,
  validateUnit as validateEvent,
  verifyUnit as verifyEvent,
  type JsonObject,
  type UnitStatus,
} from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import {
  audit,
  authorize,
  first,
  iso,
  ledgerFor,
  must,
  requireLedgerAccess,
  type Actor,
  type LedgerKind,
} from "./context.js";
import { appendEvent, unitStates, withLedger } from "./ledger.js";
import { notifyRole, notifyUser, type Notice } from "./notify.js";

interface PlotRow {
  id: string;
  code: string;
  site_id: string;
  site: string;
}

async function plotByCode(q: Queryable, code: string): Promise<PlotRow> {
  return must<PlotRow>(
    q,
    `SELECT p.id::text AS id, p.code, p.site_id::text AS site_id, s.name AS site
       FROM plot p JOIN site s ON s.id = p.site_id WHERE p.code = $1`,
    [code],
    `No surveyed plot has the code ${code}.`,
  );
}

/** The bound quantile in force at a site: a recalibration on this ledger, else the model's. */
export async function siteQuantile(
  q: Queryable,
  siteId: string,
  ledger: LedgerKind,
): Promise<{ quantile: number; coverage: number | null; recalibrated: boolean }> {
  const recal = await first<{ after_fit: { quantile: number; coverage: number | null } }>(
    q,
    "SELECT after_fit FROM recalibration WHERE site_id = $1 AND ledger = $2 ORDER BY id DESC LIMIT 1",
    [siteId, ledger],
  );
  if (recal !== undefined) {
    return {
      quantile: recal.after_fit.quantile,
      coverage: recal.after_fit.coverage,
      recalibrated: true,
    };
  }
  const cal = await first<{ haircut: number; coverage: number }>(
    q,
    "SELECT haircut, coverage FROM calibration WHERE site_id = $1 ORDER BY id DESC LIMIT 1",
    [siteId],
  );
  if (cal === undefined)
    throw new DomainError("INVALID_INPUT", "The site has no calibrated bound.");
  // The stored haircut is 1 - exp(-q), so the quantile is recovered exactly.
  return { quantile: -Math.log(1 - cal.haircut), coverage: cal.coverage, recalibrated: false };
}

// ---------- Projects and consent ----------

export async function registerProject(
  db: Db,
  actor: Actor,
  input: { readonly name: string; readonly plotCodes: readonly string[] },
): Promise<{ id: string; code: string }> {
  const role = authorize(actor, "project.register");
  const name = input.name.trim();
  if (name === "") throw new DomainError("INVALID_INPUT", "Give the project a name.");
  const codes = [...new Set(input.plotCodes.map((c) => c.trim()).filter((c) => c !== ""))];
  if (codes.length === 0) throw new DomainError("INVALID_INPUT", "Choose at least one plot.");
  const ledger = ledgerFor(actor);
  return db.transaction(async (tx) => {
    const plots = await Promise.all(codes.map((c) => plotByCode(tx, c)));
    const sites = new Set(plots.map((p) => p.site_id));
    if (sites.size !== 1)
      throw new DomainError("INVALID_INPUT", "All plots of a project must be at one site.");
    for (const p of plots) {
      const taken = await first(
        tx,
        "SELECT 1 FROM project_plot WHERE plot_id = $1 AND ledger = $2",
        [p.id, ledger],
      );
      if (taken !== undefined)
        throw new DomainError("PLOT_ALREADY_CREDITED", `Plot ${p.code} is already in a project.`);
    }
    const count = await first<{ n: number }>(
      tx,
      "SELECT count(*)::int AS n FROM project WHERE ledger = $1",
      [ledger],
    );
    const code = `PRJ-${ledger === "main" ? "M" : "S"}-${String((count?.n ?? 0) + 1).padStart(4, "0")}`;
    const row = await first<{ id: string }>(
      tx,
      "INSERT INTO project (code, name, owner_id, site_id, ledger) VALUES ($1, $2, $3, $4, $5) RETURNING id::text AS id",
      [code, name, actor.id, plots[0]?.site_id, ledger],
    );
    const id = row?.id ?? "";
    for (const p of plots) {
      await tx.query("INSERT INTO project_plot (project_id, plot_id, ledger) VALUES ($1, $2, $3)", [
        id,
        p.id,
        ledger,
      ]);
    }
    await audit(
      tx,
      actor,
      role,
      "project.registered",
      { type: "project", id: code },
      { name, plots: codes, ledger },
    );
    return { id, code };
  });
}

interface ProjectRow {
  id: string;
  code: string;
  owner_id: string;
  ledger: LedgerKind;
}

async function ownProject(q: Queryable, actor: Actor, code: string): Promise<ProjectRow> {
  const project = await must<ProjectRow>(
    q,
    "SELECT id::text AS id, code, owner_id::text AS owner_id, ledger FROM project WHERE code = $1",
    [code],
    `No project has the code ${code}.`,
  );
  if (project.owner_id !== actor.id)
    throw new DomainError("FORBIDDEN", "Only the project holder can do this.");
  return project;
}

export interface ConsentInput {
  readonly projectCode: string;
  readonly plotCode: string;
  readonly partyName: string;
  readonly partyRole: "owner" | "co_owner" | "tenant" | "community";
  readonly status: "pending" | "granted" | "withdrawn";
  /** Reference to the signed paper or file kept by the project holder. */
  readonly evidenceRef: string;
  /** Text of the signed document, hashed so the record proves which version was signed. */
  readonly documentText: string;
  readonly allocations: readonly { readonly recipient: string; readonly share: number }[];
}

/** Records consent and the agreed benefit share for one party (FR-17). */
export async function recordConsent(
  db: Db,
  actor: Actor,
  input: ConsentInput,
): Promise<{ id: string }> {
  const role = authorize(actor, "consent.record");
  if (input.partyName.trim() === "")
    throw new DomainError("INVALID_INPUT", "Name the party who consents.");
  if (input.evidenceRef.trim() === "")
    throw new DomainError("INVALID_INPUT", "Say where the signed record is kept.");
  const total = input.allocations.reduce((sum, a) => sum + a.share, 0);
  if (input.allocations.some((a) => !(a.share > 0 && a.share <= 1) || a.recipient.trim() === ""))
    throw new DomainError(
      "INVALID_INPUT",
      "Write each share on its own line as a name, a colon and a percentage, for example: Village committee: 40%. Each share must be more than 0% and at most 100%.",
    );
  if (total > 1 + 1e-9)
    throw new DomainError("INVALID_INPUT", "Benefit shares add up to more than the whole.");
  return db.transaction(async (tx) => {
    const project = await ownProject(tx, actor, input.projectCode);
    requireLedgerAccess(actor, project.ledger);
    const plot = await plotByCode(tx, input.plotCode);
    const inProject = await first(
      tx,
      "SELECT 1 FROM project_plot WHERE project_id = $1 AND plot_id = $2",
      [project.id, plot.id],
    );
    if (inProject === undefined)
      throw new DomainError("INVALID_INPUT", "That plot is not in this project.");
    const row = await first<{ id: string }>(
      tx,
      `INSERT INTO consent (plot_id, status, benefit_share, evidence_ref, project_id, party_name, party_role,
                            document_hash, recorded_by, withdrawn_at, ledger)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id::text AS id`,
      [
        plot.id,
        input.status,
        total,
        input.evidenceRef.trim(),
        project.id,
        input.partyName.trim(),
        input.partyRole,
        input.documentText.trim() === "" ? null : sha256Hex(input.documentText),
        actor.id,
        input.status === "withdrawn" ? new Date().toISOString() : null,
        project.ledger,
      ],
    );
    const id = row?.id ?? "";
    for (const a of input.allocations) {
      await tx.query(
        "INSERT INTO benefit_allocation (consent_id, recipient, share) VALUES ($1, $2, $3)",
        [id, a.recipient.trim(), a.share],
      );
    }
    await audit(
      tx,
      actor,
      role,
      "consent.recorded",
      { type: "consent", id },
      {
        plot: input.plotCode,
        status: input.status,
        benefitShare: total,
      },
    );
    return { id };
  });
}

/** Consent for a plot stands when the latest record of every party is granted. */
async function consentState(
  q: Queryable,
  plotId: string,
  ledger: LedgerKind,
): Promise<{ status: "granted" | "pending" | "withdrawn" | "none"; consentId: string | null }> {
  const rows = (
    await q.query<{ id: string; status: string }>(
      `SELECT DISTINCT ON (party_name) id::text AS id, status::text AS status
         FROM consent WHERE plot_id = $1 AND ledger = $2 ORDER BY party_name, id DESC`,
      [plotId, ledger],
    )
  ).rows;
  if (rows.length === 0) return { status: "none", consentId: null };
  if (rows.some((r) => r.status === "withdrawn")) return { status: "withdrawn", consentId: null };
  if (rows.some((r) => r.status === "pending")) return { status: "pending", consentId: null };
  const latest = rows.reduce((a, b) => (Number(b.id) > Number(a.id) ? b : a));
  return { status: "granted", consentId: latest.id };
}

/** What a prototype unit's quantity rests on. Shown wherever the unit is shown. */
export const PROTOTYPE_BASIS =
  "Prototype basis, indicative: carbon of the measured trees and saplings from the equations of the source paper, as CO2e per hectare, at the site's lower bound. Not an approved carbon method.";

// ---------- Units ----------

export interface UnitRow {
  id: string;
  code: string;
  ledger: LedgerKind;
  plot_id: string;
  plot_code: string;
  site_id: string;
  state: UnitStatus;
  unit: "tCO2e" | "index";
  project_id: string | null;
}

export async function unitByCode(q: Queryable, code: string): Promise<UnitRow> {
  return must<UnitRow>(
    q,
    `SELECT c.id::text AS id, c.code, c.ledger, c.plot_id::text AS plot_id, p.code AS plot_code,
            p.site_id::text AS site_id, c.state::text AS state, c.unit, c.project_id::text AS project_id
       FROM credit_unit c JOIN plot p ON p.id = c.plot_id WHERE c.code = $1`,
    [code],
    `No unit has the code ${code}.`,
  );
}

/**
 * Tells the project's owner about a unit, unless the owner is the one who acted. Sandbox units
 * belong to test identities only and tell nobody.
 */
export async function tellOwner(
  tx: Queryable,
  unit: { readonly project_id: string | null; readonly ledger: LedgerKind },
  notice: Notice,
  actorId: string,
): Promise<void> {
  if (unit.ledger !== "main" || unit.project_id === null) return;
  const row = await first<{ owner_id: string }>(
    tx,
    "SELECT owner_id::text AS owner_id FROM project WHERE id::text = $1",
    [unit.project_id],
  );
  if (row !== undefined) await notifyUser(tx, row.owner_id, notice, actorId);
}

export async function setState(
  tx: Queryable,
  unitId: string,
  state: UnitStatus,
  extra: Record<string, unknown> = {},
): Promise<void> {
  const columns = Object.keys(extra);
  const sets = columns.map((c, i) => `${c} = $${String(i + 3)}`);
  await tx.query(
    `UPDATE credit_unit SET state = $2, updated_at = now()${sets.length > 0 ? `, ${sets.join(", ")}` : ""} WHERE id = $1`,
    [unitId, state, ...columns.map((c) => extra[c])],
  );
}

async function openCriticalAlerts(q: Queryable, plotId: string): Promise<number> {
  const row = await first<{ n: number }>(
    q,
    `SELECT count(*)::int AS n FROM alert a JOIN device d ON d.id = a.device_id
      WHERE d.plot_id = $1 AND a.severity = 'critical' AND a.acknowledged_at IS NULL`,
    [plotId],
  );
  return row?.n ?? 0;
}

/**
 * Proposes a unit for a plot of the actor's project, writes the automatic validation report
 * and, when it passes, records the unit as validated with the report hash on the ledger.
 */
export async function proposeUnit(
  db: Db,
  actor: Actor,
  input: {
    readonly projectCode: string;
    readonly plotCode: string;
    /**
     * Prototype basis: tonnes of CO2e the plot's carbon works out to. The unit is then counted in
     * tCO2e, at the site's lower bound, and marked as a prototype. Without it the unit is an index.
     */
    readonly prototypeTonnes?: number;
  },
): Promise<{ code: string; ledger: LedgerKind; validated: boolean; reportHash: string }> {
  const role = authorize(actor, "unit.propose");
  return db.transaction(async (tx) => {
    const project = await ownProject(tx, actor, input.projectCode);
    const plot = await plotByCode(tx, input.plotCode);
    const inProject = await first(
      tx,
      "SELECT 1 FROM project_plot WHERE project_id = $1 AND plot_id = $2",
      [project.id, plot.id],
    );
    if (inProject === undefined)
      throw new DomainError("INVALID_INPUT", "That plot is not in this project.");
    const simulatedEvidence = await first(
      tx,
      "SELECT 1 FROM device WHERE plot_id = $1 AND origin = 'simulated'",
      [plot.id],
    );
    const ledger: LedgerKind =
      project.ledger === "sandbox" || simulatedEvidence !== undefined ? "sandbox" : "main";
    requireLedgerAccess(actor, ledger);

    return withLedger(tx, ledger, async () => {
      const estimate = await must<{ id: string; point: number; lower: number; level: number }>(
        tx,
        "SELECT id::text AS id, point, lower, level FROM estimate WHERE plot_id = $1 ORDER BY id DESC LIMIT 1",
        [plot.id],
        `Plot ${plot.code} has no estimate.`,
      );
      const bound = await siteQuantile(tx, plot.site_id, ledger);
      const prototype = (input.prototypeTonnes ?? 0) > 0;
      const point = prototype ? (input.prototypeTonnes ?? 0) : estimate.point;
      const quantityUnit = prototype ? "tCO2e" : "index";
      const lower = point * Math.exp(-bound.quantile);
      const count = await first<{ n: number }>(
        tx,
        "SELECT count(*)::int AS n FROM credit_unit WHERE ledger = $1",
        [ledger],
      );
      const code = `C6BD-${ledger === "main" ? "M" : "S"}-${String((count?.n ?? 0) + 1).padStart(6, "0")}`;
      const states = await unitStates(tx, ledger);
      const proposed = proposeEvent(states, {
        unitId: code,
        plotId: plot.code,
        estimate: { point, lower, level: estimate.level, unit: quantityUnit },
        estimateRef: `estimate:${estimate.id}`,
      });
      const row = await first<{ id: string }>(
        tx,
        `INSERT INTO credit_unit (plot_id, origin, estimate_id, state, quantity, unit, code, ledger, project_id,
                                  point, level, proposed_by, prototype)
         VALUES ($1, 'published_dataset', $2, 'proposed', $3, $10, $4, $5, $6, $7, $8, $9, $11)
         RETURNING id::text AS id`,
        [
          plot.id,
          estimate.id,
          lower,
          code,
          ledger,
          project.id,
          point,
          estimate.level,
          actor.id,
          quantityUnit,
          prototype,
        ],
      );
      const unitId = row?.id ?? "";
      await appendEvent(tx, ledger, unitId, proposed);

      const source = await first<{ title: string; licence: string; url: string }>(
        tx,
        `SELECT s.title, s.licence, s.url FROM plot p JOIN dataset d ON d.id = p.dataset_id
           JOIN source s ON s.id = d.source_id WHERE p.id = $1`,
        [plot.id],
      );
      const consent = await consentState(tx, plot.id, ledger);
      const report = buildValidationReport({
        unitCode: code,
        plotCode: plot.code,
        site: plot.site,
        source: source ?? null,
        estimate: { point, lower, level: estimate.level },
        quantity: proposed.type === "unit.proposed" ? proposed.quantity : Number.NaN,
        quantityUnit,
        expectedQuantity: lower,
        methodCitation: prototype ? PROTOTYPE_BASIS : null,
        siteCoverage: bound.coverage,
        siteRecalibrated: bound.recalibrated,
        openCriticalAlerts: await openCriticalAlerts(tx, plot.id),
        consentStatus: consent.status,
        generatedAt: new Date().toISOString(),
      });
      const hash = reportHash(report);
      await tx.query(
        "INSERT INTO validation_report (unit_id, ledger, passed, report, hash) VALUES ($1, $2, $3, $4, $5)",
        [unitId, ledger, report.passed, JSON.stringify(report), hash],
      );
      if (report.passed && ledger === "main")
        await notifyRole(
          tx,
          "auditor",
          { kind: "unit.to_verify", params: { code }, link: `/dashboard/auditor/units/${code}` },
          actor.id,
        );
      if (report.passed) {
        await appendEvent(
          tx,
          ledger,
          unitId,
          validateEvent(await unitStates(tx, ledger), code, hash),
        );
        await setState(tx, unitId, "validated");
      }
      await audit(
        tx,
        actor,
        role,
        "unit.proposed",
        { type: "unit", id: code },
        {
          plot: plot.code,
          ledger,
          validated: report.passed,
          reportHash: hash,
        },
      );
      return { code, ledger, validated: report.passed, reportHash: hash };
    });
  });
}

/** Re-runs validation for a unit whose first report failed, for example after recalibration. */
export async function revalidateUnit(
  db: Db,
  actor: Actor,
  unitCode: string,
): Promise<{ validated: boolean; reportHash: string }> {
  const role = authorize(actor, "unit.propose");
  return db.transaction(async (tx) => {
    const unit = await unitByCode(tx, unitCode);
    requireLedgerAccess(actor, unit.ledger);
    if (unit.state !== "proposed")
      throw new DomainError(
        "INVALID_TRANSITION",
        "Only a unit waiting for validation can be revalidated.",
      );
    const project = await must<{ owner_id: string }>(
      tx,
      "SELECT owner_id::text AS owner_id FROM project WHERE id::text = $1",
      [unit.project_id],
      "Project missing.",
    );
    if (project.owner_id !== actor.id)
      throw new DomainError("FORBIDDEN", "Only the project holder can do this.");
    return withLedger(tx, unit.ledger, async () => {
      const u = await must<{
        quantity: number;
        point: number;
        level: number;
        site: string;
        estimate_id: string;
      }>(
        tx,
        `SELECT c.quantity, c.point, c.level, s.name AS site, c.estimate_id::text AS estimate_id
           FROM credit_unit c JOIN plot p ON p.id = c.plot_id JOIN site s ON s.id = p.site_id WHERE c.id = $1`,
        [unit.id],
        "Unit missing.",
      );
      const bound = await siteQuantile(tx, unit.site_id, unit.ledger);
      const source = await first<{ title: string; licence: string; url: string }>(
        tx,
        `SELECT s.title, s.licence, s.url FROM plot p JOIN dataset d ON d.id = p.dataset_id
           JOIN source s ON s.id = d.source_id WHERE p.id = $1`,
        [unit.plot_id],
      );
      const expected = u.point * Math.exp(-bound.quantile);
      const consent = await consentState(tx, unit.plot_id, unit.ledger);
      const report = buildValidationReport({
        unitCode,
        plotCode: unit.plot_code,
        site: u.site,
        source: source ?? null,
        estimate: { point: u.point, lower: expected, level: u.level },
        quantity: u.quantity,
        quantityUnit: unit.unit,
        expectedQuantity: expected,
        methodCitation: null,
        siteCoverage: bound.coverage,
        siteRecalibrated: bound.recalibrated,
        openCriticalAlerts: await openCriticalAlerts(tx, unit.plot_id),
        consentStatus: consent.status,
        generatedAt: new Date().toISOString(),
      });
      const hash = reportHash(report);
      await tx.query(
        "INSERT INTO validation_report (unit_id, ledger, passed, report, hash) VALUES ($1, $2, $3, $4, $5)",
        [unit.id, unit.ledger, report.passed, JSON.stringify(report), hash],
      );
      if (report.passed) {
        await appendEvent(
          tx,
          unit.ledger,
          unit.id,
          validateEvent(await unitStates(tx, unit.ledger), unitCode, hash),
        );
        await setState(tx, unit.id, "validated");
      }
      await audit(
        tx,
        actor,
        role,
        "unit.revalidated",
        { type: "unit", id: unitCode },
        { validated: report.passed, reportHash: hash },
      );
      return { validated: report.passed, reportHash: hash };
    });
  });
}

/** The auditor verifies a validated unit against their own field check of its plot. */
export async function verifyUnit(
  db: Db,
  actor: Actor,
  input: { readonly unitCode: string; readonly fieldCheckId: string },
): Promise<void> {
  const role = authorize(actor, "unit.verify");
  await db.transaction(async (tx) => {
    const unit = await unitByCode(tx, input.unitCode);
    requireLedgerAccess(actor, unit.ledger);
    const check = await must<{ plot_id: string; ledger: LedgerKind; value: number }>(
      tx,
      "SELECT plot_id::text AS plot_id, ledger, value FROM field_check WHERE id::text = $1",
      [input.fieldCheckId],
      "No such field check.",
    );
    if (check.plot_id !== unit.plot_id || check.ledger !== unit.ledger)
      throw new DomainError("INVALID_INPUT", "The field check is not of this unit's plot.");
    await withLedger(tx, unit.ledger, async () => {
      const event = verifyEvent(await unitStates(tx, unit.ledger), {
        unitId: unit.code,
        verifiedBy: actor.id,
        fieldCheckRef: `field_check:${input.fieldCheckId}`,
      });
      await appendEvent(tx, unit.ledger, unit.id, event);
      await tx.query(
        "UPDATE field_check SET unit_id = $1 WHERE id::text = $2 AND unit_id IS NULL",
        [unit.id, input.fieldCheckId],
      );
      await setState(tx, unit.id, "verified", { verified_by: actor.id });
    });
    await audit(
      tx,
      actor,
      role,
      "unit.verified",
      { type: "unit", id: unit.code },
      { fieldCheck: input.fieldCheckId },
    );
    const code = { code: unit.code };
    await tellOwner(
      tx,
      unit,
      { kind: "unit.verified", params: code, link: "/dashboard/landowner" },
      actor.id,
    );
    if (unit.ledger === "main")
      await notifyRole(
        tx,
        "registry",
        { kind: "unit.verified", params: code, link: `/dashboard/registry/units/${unit.code}` },
        actor.id,
      );
  });
}

/** Issues a verified carbon unit. Needs granted consent; the verifier cannot issue (FR-18). */
export async function issueUnit(db: Db, actor: Actor, unitCode: string): Promise<void> {
  const role = authorize(actor, "unit.issue");
  await db.transaction(async (tx) => {
    const unit = await unitByCode(tx, unitCode);
    requireLedgerAccess(actor, unit.ledger);
    const consent = await consentState(tx, unit.plot_id, unit.ledger);
    await withLedger(tx, unit.ledger, async () => {
      const event = issueEvent(
        await unitStates(tx, unit.ledger),
        unit.code,
        consent.consentId === null ? "" : `consent:${consent.consentId}`,
        actor.id,
      );
      await appendEvent(tx, unit.ledger, unit.id, event);
      await setState(tx, unit.id, "issued", { issued_by: actor.id, consent_id: consent.consentId });
    });
    await audit(
      tx,
      actor,
      role,
      "unit.issued",
      { type: "unit", id: unit.code },
      { consent: consent.consentId },
    );
    await tellOwner(
      tx,
      unit,
      { kind: "unit.issued", params: { code: unit.code }, link: "/dashboard/landowner" },
      actor.id,
    );
    if (unit.ledger === "main")
      await notifyRole(
        tx,
        "buyer",
        {
          kind: "sale.listed",
          params: { code: unit.code, plot: unit.plot_code },
          link: "/dashboard/buyer",
        },
        actor.id,
      );
  });
}

export interface AuthorizationInput {
  readonly unitCode: string;
  readonly letterRef: string;
  readonly acquiringParty: string;
  readonly useType: "ndc" | "oimp";
  readonly firstTransfer: "authorization" | "issuance" | "use_or_cancellation";
  readonly correspondingAdjustment: string;
}

/** The national authority authorizes an issued unit for an Article 6 transfer. */
export async function authorizeUnit(
  db: Db,
  actor: Actor,
  input: AuthorizationInput,
): Promise<void> {
  const role = authorize(actor, "unit.authorize");
  if (input.acquiringParty.trim() === "")
    throw new DomainError("INVALID_INPUT", "Name the acquiring party.");
  await db.transaction(async (tx) => {
    const unit = await unitByCode(tx, input.unitCode);
    requireLedgerAccess(actor, unit.ledger);
    await withLedger(tx, unit.ledger, async () => {
      const event = authorizeEvent(await unitStates(tx, unit.ledger), {
        unitId: unit.code,
        letterRef: input.letterRef.trim(),
        correspondingAdjustment: input.correspondingAdjustment.trim(),
      });
      await tx.query(
        `INSERT INTO authorization_record (unit_id, ledger, letter_ref, acquiring_party, use_type, first_transfer,
                                           corresponding_adjustment, authorized_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          unit.id,
          unit.ledger,
          input.letterRef.trim(),
          input.acquiringParty.trim(),
          input.useType,
          input.firstTransfer,
          input.correspondingAdjustment.trim(),
          actor.id,
        ],
      );
      await appendEvent(tx, unit.ledger, unit.id, event);
      await setState(tx, unit.id, "authorized");
    });
    await audit(
      tx,
      actor,
      role,
      "unit.authorized",
      { type: "unit", id: unit.code },
      {
        letter: input.letterRef.trim(),
        acquiringParty: input.acquiringParty.trim(),
        useType: input.useType,
      },
    );
    await tellOwner(
      tx,
      unit,
      { kind: "unit.authorized", params: { code: unit.code }, link: "/dashboard/landowner" },
      actor.id,
    );
    if (unit.ledger === "main")
      await notifyRole(
        tx,
        "buyer",
        {
          kind: "unit.authorized",
          params: { code: unit.code },
          link: `/dashboard/buyer/units/${unit.code}`,
        },
        actor.id,
      );
  });
}

export async function retireUnit(
  db: Db,
  actor: Actor,
  input: { readonly unitCode: string; readonly beneficiary: string },
): Promise<void> {
  const role = authorize(actor, "unit.retire");
  await db.transaction(async (tx) => {
    const unit = await unitByCode(tx, input.unitCode);
    requireLedgerAccess(actor, unit.ledger);
    await withLedger(tx, unit.ledger, async () => {
      const event = retireEvent(
        await unitStates(tx, unit.ledger),
        unit.code,
        input.beneficiary.trim(),
      );
      await appendEvent(tx, unit.ledger, unit.id, event);
      await setState(tx, unit.id, "retired", { beneficiary: input.beneficiary.trim() });
    });
    await audit(
      tx,
      actor,
      role,
      "unit.retired",
      { type: "unit", id: unit.code },
      { beneficiary: input.beneficiary.trim() },
    );
    await tellOwner(
      tx,
      unit,
      {
        kind: "unit.retired",
        params: { code: unit.code, beneficiary: input.beneficiary.trim() },
        link: "/dashboard/landowner",
      },
      actor.id,
    );
  });
}

export async function rejectUnit(
  db: Db,
  actor: Actor,
  input: { readonly unitCode: string; readonly reason: string },
): Promise<void> {
  const role = authorize(actor, "unit.reject");
  await db.transaction(async (tx) => {
    const unit = await unitByCode(tx, input.unitCode);
    requireLedgerAccess(actor, unit.ledger);
    await withLedger(tx, unit.ledger, async () => {
      const event = rejectEvent(await unitStates(tx, unit.ledger), unit.code, input.reason.trim());
      await appendEvent(tx, unit.ledger, unit.id, event);
      await setState(tx, unit.id, "rejected");
    });
    await audit(
      tx,
      actor,
      role,
      "unit.rejected",
      { type: "unit", id: unit.code },
      { reason: input.reason.trim() },
    );
    await tellOwner(
      tx,
      unit,
      {
        kind: "unit.rejected",
        params: { code: unit.code, reason: input.reason.trim() },
        link: "/dashboard/landowner",
      },
      actor.id,
    );
  });
}

// ---------- Reading back ----------

export interface UnitSummary {
  readonly code: string;
  readonly ledger: LedgerKind;
  readonly plotCode: string;
  readonly site: string;
  readonly projectCode: string | null;
  readonly state: UnitStatus;
  readonly quantity: number;
  readonly point: number | null;
  readonly unit: "tCO2e" | "index";
  readonly level: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export async function listUnits(
  q: Queryable,
  filter: {
    readonly ledger?: LedgerKind;
    readonly ownerId?: string;
    readonly state?: UnitStatus;
  } = {},
): Promise<UnitSummary[]> {
  const rows = (
    await q.query<{
      code: string;
      ledger: LedgerKind;
      plot_code: string;
      site: string;
      project_code: string | null;
      state: UnitStatus;
      quantity: number;
      point: number | null;
      unit: "tCO2e" | "index";
      level: number | null;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT c.code, c.ledger, p.code AS plot_code, s.name AS site, pr.code AS project_code,
              c.state::text AS state, c.quantity, c.point, c.unit, c.level, c.created_at, c.updated_at
         FROM credit_unit c JOIN plot p ON p.id = c.plot_id JOIN site s ON s.id = p.site_id
         LEFT JOIN project pr ON pr.id = c.project_id
        WHERE ($1::ledger_kind IS NULL OR c.ledger = $1)
          AND ($2::uuid IS NULL OR pr.owner_id = $2)
          AND ($3::unit_state IS NULL OR c.state = $3)
        ORDER BY c.id DESC`,
      [filter.ledger ?? null, filter.ownerId ?? null, filter.state ?? null],
    )
  ).rows;
  return rows.map((r) => ({
    code: r.code,
    ledger: r.ledger,
    plotCode: r.plot_code,
    site: r.site,
    projectCode: r.project_code,
    state: r.state,
    quantity: r.quantity,
    point: r.point,
    unit: r.unit,
    level: r.level,
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  }));
}

export interface UnitDetail extends UnitSummary {
  readonly reports: readonly {
    readonly passed: boolean;
    readonly hash: string;
    readonly report: JsonObject;
    readonly createdAt: string;
  }[];
  readonly events: readonly {
    readonly seq: number;
    readonly type: string;
    readonly hash: string;
    readonly at: string;
  }[];
  readonly authorization: JsonObject | null;
  readonly consent: { readonly status: string };
}

export async function unitDetail(q: Queryable, code: string): Promise<UnitDetail | null> {
  const [summary] = (await listUnits(q)).filter((u) => u.code === code);
  if (summary === undefined) return null;
  const unit = await unitByCode(q, code);
  const reports = (
    await q.query<{ passed: boolean; hash: string; report: JsonObject; created_at: Date }>(
      "SELECT passed, hash, report, created_at FROM validation_report WHERE unit_id = $1 ORDER BY id",
      [unit.id],
    )
  ).rows.map((r) => ({
    passed: r.passed,
    hash: r.hash,
    report: r.report,
    createdAt: iso(r.created_at),
  }));
  const events = (
    await q.query<{ seq: string; payload: { type: string }; hash: string; at: Date }>(
      "SELECT seq::text AS seq, payload, hash, at FROM ledger_entry WHERE unit_id = $1 ORDER BY ledger_entry.seq",
      [unit.id],
    )
  ).rows.map((r) => ({ seq: Number(r.seq), type: r.payload.type, hash: r.hash, at: iso(r.at) }));
  const auth = await first<JsonObject>(
    q,
    `SELECT letter_ref AS "letterRef", acquiring_party AS "acquiringParty", use_type AS "useType",
            first_transfer AS "firstTransfer", corresponding_adjustment AS "correspondingAdjustment",
            authorized_at::text AS "authorizedAt"
       FROM authorization_record WHERE unit_id = $1`,
    [unit.id],
  );
  const consent = await consentState(q, unit.plot_id, unit.ledger);
  return {
    ...summary,
    reports,
    events,
    authorization: auth ?? null,
    consent: { status: consent.status },
  };
}
