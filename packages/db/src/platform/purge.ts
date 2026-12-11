import type { Db, Queryable } from "../db.js";
import { audit, authorize, type Actor } from "./context.js";

export interface PurgeCounts {
  readonly devices: number;
  readonly messages: number;
  readonly rejections: number;
  readonly sandboxEntries: number;
  readonly sandboxUnits: number;
  readonly sandboxProjects: number;
}

async function count(tx: Queryable, sql: string): Promise<number> {
  return (await tx.query<{ n: number }>(sql)).rows[0]?.n ?? 0;
}

/**
 * Removes everything that rests on simulated readings or test identities: simulated devices
 * with their readings, alerts and feed, and the whole sandbox ledger with its units,
 * projects, consents, field checks and recalibrations. The main ledger is never touched.
 * One entry in the audit log records what went. Pass a null actor only from the command line.
 */
export async function purgeSimulated(db: Db, actor: Actor | null): Promise<PurgeCounts> {
  const role = actor === null ? null : authorize(actor, "data.purge");
  return db.transaction(async (tx) => {
    const counts: PurgeCounts = {
      devices: await count(tx, "SELECT count(*)::int AS n FROM device WHERE origin = 'simulated'"),
      messages: await count(
        tx,
        "SELECT count(*)::int AS n FROM reading_message WHERE origin = 'simulated'",
      ),
      rejections: await count(
        tx,
        "SELECT count(*)::int AS n FROM reading_rejection WHERE origin = 'simulated'",
      ),
      sandboxEntries: await count(
        tx,
        "SELECT count(*)::int AS n FROM ledger_entry WHERE ledger = 'sandbox'",
      ),
      sandboxUnits: await count(
        tx,
        "SELECT count(*)::int AS n FROM credit_unit WHERE ledger = 'sandbox'",
      ),
      sandboxProjects: await count(
        tx,
        "SELECT count(*)::int AS n FROM project WHERE ledger = 'sandbox'",
      ),
    };
    // The ledger guard lets sandbox entries go only while this setting is on, for this transaction.
    await tx.query("SELECT set_config('carbon_iq.purge', 'on', true)");
    await tx.exec(`
      DELETE FROM ledger_entry WHERE ledger = 'sandbox';
      DELETE FROM ledger_batch WHERE ledger = 'sandbox';
      DELETE FROM validation_report WHERE ledger = 'sandbox';
      DELETE FROM authorization_record WHERE ledger = 'sandbox';
      DELETE FROM field_check WHERE ledger = 'sandbox';
      DELETE FROM recalibration WHERE ledger = 'sandbox';
      DELETE FROM credit_unit WHERE ledger = 'sandbox';
      DELETE FROM consent WHERE ledger = 'sandbox';
      DELETE FROM project WHERE ledger = 'sandbox';
      DELETE FROM device WHERE origin = 'simulated';
      DELETE FROM reading_rejection WHERE origin = 'simulated';
    `);
    await tx.query("SELECT set_config('carbon_iq.purge', 'off', true)");
    await audit(
      tx,
      actor,
      role,
      "data.purged_simulated",
      { type: "dataset", id: "simulated" },
      { ...counts },
    );
    return counts;
  });
}
