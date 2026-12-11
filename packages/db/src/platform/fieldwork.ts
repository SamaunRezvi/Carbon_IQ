import { DomainError, recalibrate, stratifiedSample, type SiteFit } from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import {
  audit,
  authorize,
  first,
  iso,
  ledgerFor,
  must,
  type Actor,
  type LedgerKind,
} from "./context.js";
import { siteQuantile } from "./credits.js";

export interface FieldCheckInput {
  readonly plotCode: string;
  /** Stand structure index the auditor measured, in cm2 m. */
  readonly value: number;
  readonly method: string;
  readonly measuredOn: string;
  readonly notes: string;
  /** Optional tree list: [species, dbh cm, height m]. */
  readonly trees: readonly (readonly [string, number, number])[];
}

/** The auditor's own measurement of a plot (FR-09). */
export async function recordFieldCheck(
  db: Db,
  actor: Actor,
  input: FieldCheckInput,
): Promise<{ id: string }> {
  const role = authorize(actor, "field.measure");
  if (!(Number.isFinite(input.value) && input.value > 0))
    throw new DomainError("INVALID_INPUT", "The measured value must be above zero.");
  if (input.method.trim() === "")
    throw new DomainError("INVALID_INPUT", "Describe the method used.");
  const day = Date.parse(input.measuredOn);
  if (Number.isNaN(day) || day > Date.now())
    throw new DomainError("INVALID_INPUT", "The measurement date must be a past date.");
  for (const [species, dbh, height] of input.trees) {
    if (species.trim() === "" || !(dbh > 0 && dbh < 300) || !(height > 0 && height < 80))
      throw new DomainError(
        "INVALID_INPUT",
        "Each tree needs a species, a diameter under 300 cm and a height under 80 m.",
      );
  }
  const ledger = ledgerFor(actor);
  return db.transaction(async (tx) => {
    const plot = await must<{ id: string }>(
      tx,
      "SELECT id::text AS id FROM plot WHERE code = $1",
      [input.plotCode],
      `No surveyed plot has the code ${input.plotCode}.`,
    );
    const row = await first<{ id: string }>(
      tx,
      `INSERT INTO field_check (plot_id, ledger, auditor_id, value, value_unit, method, trees, measured_on, notes)
       VALUES ($1, $2, $3, $4, 'cm2 m', $5, $6, $7, $8) RETURNING id::text AS id`,
      [
        plot.id,
        ledger,
        actor.id,
        input.value,
        input.method.trim(),
        JSON.stringify(input.trees),
        input.measuredOn,
        input.notes.trim(),
      ],
    );
    const id = row?.id ?? "";
    await audit(
      tx,
      actor,
      role,
      "field.measured",
      { type: "field_check", id },
      { plot: input.plotCode, value: input.value, ledger },
    );
    return { id };
  });
}

export interface RecalibrationResult {
  readonly site: string;
  readonly before: SiteFit;
  readonly after: SiteFit;
  readonly plots: readonly {
    readonly plotCode: string;
    readonly point: number;
    readonly observed: number;
  }[];
}

/** Rebuilds a site's bound from the latest field check of each plot and records before and after. */
export async function recalibrateSite(
  db: Db,
  actor: Actor,
  siteName: string,
): Promise<RecalibrationResult> {
  const role = authorize(actor, "site.recalibrate");
  const ledger = ledgerFor(actor);
  return db.transaction(async (tx) => {
    const site = await must<{ id: string; name: string }>(
      tx,
      "SELECT id::text AS id, name FROM site WHERE name = $1",
      [siteName],
      `No site is called ${siteName}.`,
    );
    const level = await must<{ level: number }>(
      tx,
      "SELECT e.level FROM estimate e JOIN plot p ON p.id = e.plot_id WHERE p.site_id = $1 LIMIT 1",
      [site.id],
      "The site has no estimates.",
    );
    const plots = (
      await tx.query<{ code: string; point: number; observed: number }>(
        `SELECT DISTINCT ON (p.id) p.code, e.point, f.value AS observed
           FROM field_check f JOIN plot p ON p.id = f.plot_id
           JOIN LATERAL (SELECT point FROM estimate WHERE plot_id = p.id ORDER BY id DESC LIMIT 1) e ON true
          WHERE p.site_id = $1 AND f.ledger = $2
          ORDER BY p.id, f.measured_on DESC, f.id DESC`,
        [site.id, ledger],
      )
    ).rows;
    if (plots.length === 0)
      throw new DomainError("INVALID_INPUT", "Record at least one field check at this site first.");
    // Always start from the model's cross-site bound, never from an earlier recalibration.
    const cal = await must<{ haircut: number }>(
      tx,
      "SELECT haircut FROM calibration WHERE site_id = $1 ORDER BY id DESC LIMIT 1",
      [site.id],
      "The site has no calibrated bound.",
    );
    const { before, after } = recalibrate(
      -Math.log(1 - cal.haircut),
      plots.map((p) => ({ plotId: p.code, point: p.point, observed: p.observed })),
      level.level,
    );
    await tx.query(
      "INSERT INTO recalibration (site_id, ledger, run_by, plots_used, before_fit, after_fit) VALUES ($1, $2, $3, $4, $5, $6)",
      [site.id, ledger, actor.id, plots.length, JSON.stringify(before), JSON.stringify(after)],
    );
    await audit(
      tx,
      actor,
      role,
      "site.recalibrated",
      { type: "site", id: site.name },
      {
        plots: plots.length,
        haircutBefore: before.haircut,
        haircutAfter: after.haircut,
        ledger,
      },
    );
    return {
      site: site.name,
      before,
      after,
      plots: plots.map((p) => ({ plotCode: p.code, point: p.point, observed: p.observed })),
    };
  });
}

export interface RecalibrationRow {
  readonly site: string;
  readonly ledger: LedgerKind;
  readonly plotsUsed: number;
  readonly before: SiteFit;
  readonly after: SiteFit;
  readonly runBy: string;
  readonly at: string;
}

export async function listRecalibrations(q: Queryable): Promise<RecalibrationRow[]> {
  const rows = (
    await q.query<{
      site: string;
      ledger: LedgerKind;
      plots_used: number;
      before_fit: SiteFit;
      after_fit: SiteFit;
      name: string;
      created_at: Date;
    }>(
      `SELECT s.name AS site, r.ledger, r.plots_used, r.before_fit, r.after_fit, u.name, r.created_at
         FROM recalibration r JOIN site s ON s.id = r.site_id JOIN app_user u ON u.id = r.run_by
        ORDER BY r.id DESC`,
    )
  ).rows;
  return rows.map((r) => ({
    site: r.site,
    ledger: r.ledger,
    plotsUsed: r.plots_used,
    before: r.before_fit,
    after: r.after_fit,
    runBy: r.name,
    at: iso(r.created_at),
  }));
}

export interface FieldCheckRow {
  readonly id: string;
  readonly plotCode: string;
  readonly site: string;
  readonly value: number;
  readonly method: string;
  readonly measuredOn: string;
  readonly auditor: string;
  readonly ledger: LedgerKind;
  readonly unitCode: string | null;
}

export async function listFieldChecks(q: Queryable): Promise<FieldCheckRow[]> {
  const rows = (
    await q.query<{
      id: string;
      code: string;
      site: string;
      value: number;
      method: string;
      measured_on: Date | string;
      name: string;
      ledger: LedgerKind;
      unit_code: string | null;
    }>(
      `SELECT f.id::text AS id, p.code, s.name AS site, f.value, f.method, f.measured_on, u.name, f.ledger, c.code AS unit_code
         FROM field_check f JOIN plot p ON p.id = f.plot_id JOIN site s ON s.id = p.site_id
         JOIN app_user u ON u.id = f.auditor_id LEFT JOIN credit_unit c ON c.id = f.unit_id
        ORDER BY f.id DESC`,
    )
  ).rows;
  return rows.map((r) => ({
    id: r.id,
    plotCode: r.code,
    site: r.site,
    value: r.value,
    method: r.method,
    measuredOn: iso(r.measured_on).slice(0, 10),
    auditor: r.name,
    ledger: r.ledger,
    unitCode: r.unit_code,
  }));
}

/** Plots to measure next at a site, stratified by tidal position and age class (FR-10). */
export async function suggestPlots(
  q: Queryable,
  siteName: string,
  count: number,
  seed: number,
): Promise<string[]> {
  const rows = (
    await q.query<{ code: string; position: string | null; age: number | null }>(
      `SELECT p.code, p.attributes->>'position' AS position, (p.attributes->>'ageYears')::float AS age
         FROM plot p JOIN site s ON s.id = p.site_id WHERE s.name = $1 AND p.code IS NOT NULL`,
      [siteName],
    )
  ).rows;
  const ageClass = (age: number | null): string =>
    age === null
      ? "unknown age"
      : age < 15
        ? "under 15 y"
        : age < 30
          ? "15 to 29 y"
          : "30 y and over";
  return stratifiedSample(
    rows.map((r) => ({ id: r.code, stratum: `${r.position ?? "unknown"} / ${ageClass(r.age)}` })),
    count,
    seed,
  ).map((c) => c.id);
}

export { siteQuantile };
