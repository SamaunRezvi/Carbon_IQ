"use server";

import { DomainError } from "@carbon-iq/core";
import { endSession, requestAccess, type AskableRole } from "@carbon-iq/db";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { LOCALE_COOKIE, isLocale } from "@/lib/i18n";
import { accountText } from "@/lib/messages/account";
import { database } from "@/lib/server/db";
import { safeNext } from "@/lib/server/google";
import { requestLocale } from "@/lib/server/locale";
import { SESSION_COOKIE, sessionAccount } from "@/lib/server/session";

export async function signOutAction(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value ?? "";
  const db = database();
  if (db !== null && token !== "") await endSession(db, token);
  jar.delete(SESSION_COOKIE);
  redirect("/");
}

export async function requestAccessAction(_s: ActionState, form: FormData): Promise<ActionState> {
  const t = accountText(await requestLocale());
  const account = await sessionAccount();
  const db = database();
  if (account === null || db === null) return { ok: false, message: t.signInFirst };
  const role = form.get("role");
  if (role !== "landowner" && role !== "buyer") return { ok: false, message: t.chooseRole };
  const note = form.get("note");
  try {
    await requestAccess(
      db,
      account,
      role satisfies AskableRole,
      typeof note === "string" ? note : "",
    );
  } catch (error) {
    if (error instanceof DomainError || (error as Error).name === "DomainError") {
      const message = (error as Error).message;
      if (message.includes("already waiting")) return { ok: false, message: t.alreadyWaiting };
      if (message.includes("already has")) return { ok: false, message: t.alreadyHas };
    }
    console.error("Access request failed", error);
    return { ok: false, message: t.failed };
  }
  revalidatePath("/account");
  return { ok: true, message: t.sent };
}

/** Saves the chosen language for a year and goes back to the page it was chosen on. */
export async function setLanguageAction(form: FormData): Promise<void> {
  const lang = form.get("lang");
  const back = form.get("back");
  if (isLocale(lang))
    (await cookies()).set(LOCALE_COOKIE, lang, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
  redirect(safeNext(typeof back === "string" ? back : "/"));
}
