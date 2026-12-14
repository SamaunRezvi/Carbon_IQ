"use server";

import { DomainError, isRole, type Role } from "@carbon-iq/core";
import {
  acknowledgeAlert,
  addCalibration,
  answerCounter,
  answerOffer,
  approveUnit,
  authorizeUnit,
  claimPurchase,
  decideSale,
  createStation,
  createUser,
  decideAccess,
  issueForSale,
  issueTemporaryPassword,
  issueUnit,
  judgeMessage,
  makeOffer,
  planFeed,
  proposeUnit,
  purgeSimulated,
  recalibrateSite,
  recordConsent,
  recordFieldCheck,
  registerDevice,
  registerProject,
  rejectUnit,
  resetDemoData,
  retireDevice,
  retireUnit,
  revalidateUnit,
  sealLedger,
  setDisabled,
  setRoles,
  submitPlot,
  takeAskingPrice,
  verifyUnit,
  type Actor,
  type Db,
} from "@carbon-iq/db";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { database } from "@/lib/server/db";
import { currentActor } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import type { Locale } from "@/lib/i18n";
import { ROLE_NAME } from "@/lib/messages/account";
import { landownerText, plainError } from "@/lib/messages/landowner";
import { tx } from "@/lib/messages/workspace";
import { prototypeTonnes } from "@/lib/prototype-credit";

const fail = (message: string): ActionState => ({ ok: false, message });

async function act(
  role: string,
  run: (db: Db, actor: Actor, locale: Locale) => Promise<string>,
): Promise<ActionState> {
  const locale = await requestLocale();
  const t = landownerText(locale);
  const db = database();
  if (db === null) return fail(t.noDatabase);
  if (!isRole(role)) return fail(t.unknownWorkspace);
  try {
    const actor = await currentActor(db, role);
    if (actor === null) return fail(t.notAllowed);
    const message = await run(db, actor, locale);
    revalidatePath(`/dashboard/${role}`, "layout");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof DomainError || (error as Error).name === "DomainError") {
      const e = error as DomainError;
      return fail(plainError(locale, e.code, e.message));
    }
    console.error("Workspace action failed", error);
    return fail(t.serverFailed);
  }
}

const text = (form: FormData, key: string): string => {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
};

/** Farmers may type Bangla digits, so they are turned into the digits the parser reads. */
const latinDigits = (value: string): string =>
  value.replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6));

const num = (form: FormData, key: string): number => {
  const raw = text(form, key);
  return raw === "" ? Number.NaN : Number(raw);
};

const list = (form: FormData, key: string): string[] =>
  form
    .getAll(key)
    .flatMap((v) => (typeof v === "string" ? v.split(/[\s,]+/) : []))
    .map((v) => v.trim())
    .filter((v) => v !== "");

// ---------- Landowner ----------

/** The plot picker sends "project:plot" in one field, so the person chooses once. */
const target = (form: FormData): { projectCode: string; plotCode: string } => {
  const [projectCode = "", plotCode = ""] = text(form, "target").split(":");
  return { projectCode, plotCode };
};

export async function registerProjectAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const t = landownerText(locale);
    const { code } = await registerProject(db, actor, {
      name: text(form, "name"),
      plotCodes: list(form, "plots"),
    });
    return `${t.projectRegistered} ${code}`;
  });
}

/** One benefit line: "Name: 40%", "Name = 0.4" or "Name 40%". An unreadable line gets share 0. */
function shareOfLine(line: string): { recipient: string; share: number } {
  const m = /^(.*?)\s*[:=]\s*(\S*)$/.exec(line) ?? /^(.*\S)\s+(\d[\d.]*%?)$/.exec(line);
  const recipient = (m?.[1] ?? line).trim();
  const raw = m?.[2] ?? "";
  const share = Number(raw.replace("%", "")) / (raw.includes("%") ? 100 : 1);
  return { recipient, share: Number.isFinite(share) ? share : 0 };
}

export async function recordConsentAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const t = landownerText(locale);
    // One recipient per line, "Name: 0.6" or "Name: 60%".
    const allocations = latinDigits(text(form, "recipients"))
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "")
      .map(shareOfLine);
    const partyRole = text(form, "partyRole");
    const status = text(form, "status");
    await recordConsent(db, actor, {
      ...target(form),
      partyName: text(form, "partyName"),
      partyRole:
        partyRole === "co_owner" || partyRole === "tenant" || partyRole === "community"
          ? partyRole
          : "owner",
      status: status === "pending" || status === "withdrawn" ? status : "granted",
      evidenceRef: text(form, "evidenceRef"),
      documentText: text(form, "documentText"),
      allocations,
    });
    return t.consentSaved;
  });
}

export async function proposeUnitAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const t = landownerText(locale);
    const unit = await proposeUnit(db, actor, target(form));
    return unit.validated
      ? `${t.unit} ${unit.code} ${t.unitAskedPassed}`
      : `${t.unit} ${unit.code} ${t.unitAskedFailed}`;
  });
}

export async function revalidateUnitAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const t = landownerText(locale);
    const r = await revalidateUnit(db, actor, text(form, "unit"));
    return r.validated ? t.recheckPassed : t.recheckFailed;
  });
}

// ---------- Auditor ----------

export async function fieldCheckAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const { id } = await recordFieldCheck(db, actor, {
      plotCode: text(form, "plot"),
      value: num(form, "value"),
      method: text(form, "method"),
      measuredOn: text(form, "measuredOn"),
      notes: text(form, "notes"),
      trees: [],
    });
    return tr("Field check {id} recorded.", { id });
  });
}

export async function verifyUnitAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    await verifyUnit(db, actor, {
      unitCode: text(form, "unit"),
      fieldCheckId: text(form, "check"),
    });
    return tr("Unit verified.");
  });
}

export async function rejectUnitAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    await rejectUnit(db, actor, { unitCode: text(form, "unit"), reason: text(form, "reason") });
    return tr("Unit rejected.");
  });
}

export async function recalibrateAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const r = await recalibrateSite(db, actor, text(form, "site"));
    const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
    return tr(
      "{site}: share withheld {before} before, {after} after, from {plots} measured plots.",
      {
        site: r.site,
        before: pct(r.before.haircut),
        after: pct(r.after.haircut),
        plots: r.after.plots,
      },
    );
  });
}

export async function acknowledgeAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    await acknowledgeAlert(db, actor, text(form, "alert"), text(form, "note"));
    return tr("Alert closed.");
  });
}

export async function judgeAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const verdict = text(form, "verdict") === "disputed" ? "disputed" : "verified";
    await judgeMessage(db, actor, text(form, "message"), verdict);
    return verdict === "disputed" ? tr("Message marked disputed.") : tr("Message marked verified.");
  });
}

// ---------- Registry, regulator, buyer ----------

export async function issueAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    await issueUnit(db, actor, text(form, "unit"));
    return tr("Unit issued.");
  });
}

export async function retireAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    await retireUnit(db, actor, {
      unitCode: text(form, "unit"),
      beneficiary: text(form, "beneficiary"),
    });
    return tr("Unit retired.");
  });
}

export async function sealAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const batch = await sealLedger(db, actor, text(form, "ledger") === "main" ? "main" : "sandbox");
    return batch === null
      ? tr("No open entries to seal.")
      : tr("Sealed {count} entries in batch {id}.", { count: batch.entries, id: batch.id });
  });
}

export async function authorizeAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const use = text(form, "useType");
    const first = text(form, "firstTransfer");
    await authorizeUnit(db, actor, {
      unitCode: text(form, "unit"),
      letterRef: text(form, "letterRef"),
      acquiringParty: text(form, "acquiringParty"),
      useType: use === "oimp" ? "oimp" : "ndc",
      firstTransfer:
        first === "issuance" || first === "use_or_cancellation" ? first : "authorization",
      correspondingAdjustment: text(form, "adjustment"),
    });
    return tr("Authorization recorded.");
  });
}

// ---------- Administrator ----------

const rolesFrom = (form: FormData): Role[] =>
  form.getAll("roles").filter((r): r is Role => typeof r === "string" && isRole(r));

export async function createUserAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const user = await createUser(db, actor, {
      email: text(form, "email"),
      name: text(form, "name"),
      roles: rolesFrom(form),
    });
    return tr("Account for {name} created.", { name: user.name });
  });
}

export async function issuePasswordAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const { password } = await issueTemporaryPassword(db, actor, text(form, "user"));
    return tr(
      "Temporary password: {password}  Give it to the person in private. It works once to sign in, and they must choose their own password straight away. It is not shown again.",
      { password },
    );
  });
}

export async function decideAccessAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const decision = text(form, "decision") === "approved" ? "approved" : "rejected";
    const saved = await decideAccess(
      db,
      actor,
      text(form, "request"),
      decision,
      text(form, "reason"),
    );
    return decision === "approved"
      ? tr("{name} can now act as {role}.", {
          name: saved.name,
          role: ROLE_NAME[locale][saved.role],
        })
      : tr("Request from {name} refused.", { name: saved.name });
  });
}

export async function setRolesAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const user = await setRoles(db, actor, text(form, "user"), rolesFrom(form));
    return tr("Roles for {name} saved.", { name: user.name });
  });
}

export async function setDisabledAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const disable = text(form, "disable") === "true";
    await setDisabled(db, actor, text(form, "user"), disable);
    return disable ? tr("Account disabled.") : tr("Account enabled.");
  });
}

export async function registerDeviceAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const plot = text(form, "plot");
    await registerDevice(db, actor, {
      id: text(form, "id"),
      siteName: text(form, "site"),
      plotCode: plot === "" ? null : plot,
      label: text(form, "label"),
      publicKey: text(form, "publicKey"),
      variables: list(form, "variables"),
      origin: "device",
    });
    return tr("Device registered.");
  });
}

export async function addStationAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const id = text(form, "id");
    await createStation(db, actor, {
      id,
      siteName: text(form, "site"),
      plotCode: text(form, "plot"),
      label: text(form, "label"),
      variables: list(form, "variables"),
    });
    const now = Date.now();
    const planned = await planFeed(db, actor, {
      deviceId: id,
      from: new Date(now - 24 * 3600 * 1000),
      to: new Date(now + 24 * 3600 * 1000),
      stepMinutes: 15,
      seed: now % 2147483647,
    });
    return tr("Station {id} added with {count} messages planned.", { id, count: planned });
  });
}

export async function calibrationAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    await addCalibration(db, actor, {
      deviceId: text(form, "device"),
      variable: text(form, "variable"),
      offset: num(form, "offset"),
      scale: num(form, "scale"),
      reference: text(form, "reference"),
      certificate: text(form, "certificate"),
      performedAt: new Date(text(form, "performedAt")).toISOString(),
      validUntil: new Date(text(form, "validUntil")).toISOString(),
    });
    return tr("Calibration recorded.");
  });
}

export async function retireDeviceAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    await retireDevice(db, actor, text(form, "device"));
    return tr("Device retired.");
  });
}

export async function purgeAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    if (text(form, "confirm") !== "DELETE")
      throw new DomainError("INVALID_INPUT", tr("Type DELETE to confirm."));
    const c = await purgeSimulated(db, actor);
    return tr("Removed {devices} stations, {messages} messages and {units} sandbox units.", {
      devices: c.devices,
      messages: c.messages,
      units: c.sandboxUnits,
    });
  });
}

// ---------- The selling loop ----------

/** "1,500" and Bangla digits are both read as numbers. */
const amount = (form: FormData, key: string): number =>
  Number(latinDigits(text(form, key)).replace(/,/g, ""));

export async function submitPlotAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const tr = tx(locale);
    const plotCode = text(form, "plot");
    const tonnes = prototypeTonnes(plotCode);
    if (tonnes === null)
      throw new DomainError("INVALID_INPUT", "This plot has no carbon figure to offer yet.");
    const result = await submitPlot(db, actor, {
      plotCode,
      priceBdt: amount(form, "price"),
      shares: latinDigits(text(form, "shares"))
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "")
        .map(shareOfLine),
      prototypeTonnes: tonnes,
    });
    return result.validated
      ? tr("Sent. An auditor will check plot {plot} next.", { plot: plotCode })
      : tr("Sent, but this plot needs more checking before an auditor can see it.");
  });
}

export async function approveUnitAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    await approveUnit(db, actor, {
      unitCode: text(form, "unit"),
      measured: amount(form, "measured"),
      method: text(form, "method"),
      measuredOn: text(form, "measuredOn"),
      notes: "",
    });
    return tx(locale)("Approved. The registry can issue it now.");
  });
}

export async function issueForSaleAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    await issueForSale(db, actor, text(form, "unit"));
    return tx(locale)("Issued. Buyers can see it now.");
  });
}

export async function takeAskingAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    await takeAskingPrice(db, actor, text(form, "unit"), text(form, "country"));
    return tx(locale)("Price agreed. Pay the landowner, then write the payment number below.");
  });
}

export async function makeOfferAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    await makeOffer(db, actor, {
      unitCode: text(form, "unit"),
      price: amount(form, "price"),
      currency: text(form, "currency") === "USD" ? "USD" : "BDT",
      country: text(form, "country"),
    });
    return tx(locale)("Offer sent. The landowner has 5 minutes to answer.");
  });
}

export async function answerOfferAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const choice = text(form, "answer");
    const answer = choice === "accept" ? "accept" : choice === "counter" ? "counter" : "refuse";
    await answerOffer(db, actor, {
      haggleId: text(form, "talk"),
      answer,
      ...(answer === "counter" ? { price: amount(form, "price") } : {}),
    });
    const tr = tx(locale);
    return answer === "accept"
      ? tr("Accepted. The buyer can pay now.")
      : answer === "counter"
        ? tr("Your price was sent. The buyer has 5 minutes to answer.")
        : tr("Refused. The unit is open for sale again.");
  });
}

export async function answerCounterAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const accept = text(form, "answer") === "yes";
    await answerCounter(db, actor, { haggleId: text(form, "talk"), accept });
    return accept
      ? tx(locale)("Price agreed. Pay the landowner, then write the payment number below.")
      : tx(locale)("Done. The talk is closed and the unit is open for sale again.");
  });
}

export async function buyUnitAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    await claimPurchase(db, actor, {
      unitCode: text(form, "unit"),
      reference: text(form, "reference"),
    });
    return tx(locale)("Sent. The landowner will confirm that the money arrived.");
  });
}

export async function answerSaleAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    const received = text(form, "answer") === "yes";
    await decideSale(db, actor, { saleId: text(form, "sale"), received });
    return received
      ? tx(locale)("Done. The unit is sold.")
      : tx(locale)("Done. The unit is open for sale again.");
  });
}

export async function resetDemoAction(role: string, _s: ActionState, form: FormData) {
  return act(role, async (db, actor, locale) => {
    await resetDemoData(db, actor, text(form, "phrase"));
    return tx(locale)("Done. All workspaces are empty again. Accounts and roles are kept.");
  });
}
