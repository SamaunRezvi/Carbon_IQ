"use server";

import { DomainError } from "@carbon-iq/core";
import {
  MAX_NAME,
  endSession,
  removePhoto,
  renameUser,
  requestAccess,
  setOwnPhoto,
  type AskableRole,
} from "@carbon-iq/db";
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

const MAX_PHOTO_BYTES = 150 * 1024;

/** Reads the file's real type from its first bytes, not from the name or the type it claims. */
function imageType(bytes: Uint8Array): "png" | "jpeg" | "webp" | null {
  const is = (at: number, ...values: number[]): boolean =>
    values.every((v, i) => bytes[at + i] === v);
  if (is(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (is(0, 0xff, 0xd8, 0xff)) return "jpeg";
  if (is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50)) return "webp";
  return null;
}

/** Saves the name and, when one is chosen, the picture. */
export async function updateProfileAction(_s: ActionState, form: FormData): Promise<ActionState> {
  const t = accountText(await requestLocale());
  const account = await sessionAccount();
  const db = database();
  if (account === null || db === null) return { ok: false, message: t.signInFirst };
  const name = form.get("name");
  if (typeof name !== "string" || name.trim() === "" || name.trim().length > MAX_NAME)
    return { ok: false, message: t.profileName };
  const file = form.get("photo");
  const wantsRemove = form.get("remove") === "on";
  let upload: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_PHOTO_BYTES) return { ok: false, message: t.profilePhotoBad };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = imageType(bytes);
    if (kind === null) return { ok: false, message: t.profilePhotoBad };
    upload = `data:image/${kind};base64,${Buffer.from(bytes).toString("base64")}`;
  }
  try {
    await renameUser(db, account, name);
    if (upload !== null) await setOwnPhoto(db, account, upload);
    else if (wantsRemove) await removePhoto(db, account);
  } catch (error) {
    if (error instanceof DomainError || (error as Error).name === "DomainError")
      return { ok: false, message: t.profilePhotoBad };
    console.error("Profile update failed", error);
    return { ok: false, message: t.profileFailed };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: t.profileSaved };
}
