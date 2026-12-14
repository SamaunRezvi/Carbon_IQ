"use server";

import { DomainError } from "@carbon-iq/core";
import {
  changePassword,
  newVerifyToken,
  requestPasswordReset,
  resetPassword,
  signInWithPassword,
  signUpWithPassword,
  verifyEmail,
} from "@carbon-iq/db";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { passwordText } from "@/lib/messages/password";
import { database } from "@/lib/server/db";
import { landingFor } from "@/lib/home";
import { safeNext } from "@/lib/server/google";
import { requestLocale } from "@/lib/server/locale";
import { mailConfigured, sendMail, siteOrigin } from "@/lib/server/mail";
import { SESSION_COOKIE, openSession, sessionAccount } from "@/lib/server/session";

const fail = (message: string): ActionState => ({ ok: false, message });
const field = (form: FormData, key: string): string => {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
};

/** Mails a link to confirm an address. Failure to send never blocks the person. */
async function mailVerify(
  locale: Awaited<ReturnType<typeof requestLocale>>,
  to: string,
  token: string,
) {
  const t = passwordText(locale);
  const link = `${await siteOrigin()}/verify-email?token=${encodeURIComponent(token)}`;
  return sendMail(to, t.mailSubjectVerify, `${t.mailVerifyBody}\n\n${link}\n\n${t.mailIgnore}\n`);
}

export async function passwordSignInAction(_s: ActionState, form: FormData): Promise<ActionState> {
  const locale = await requestLocale();
  const t = passwordText(locale);
  const db = database();
  if (db === null) return fail(t.failed);
  const email = field(form, "email").trim();
  const password = field(form, "password");
  if (email === "" || password === "") return fail(t.wrong);
  let result;
  try {
    result = await signInWithPassword(db, email, password);
  } catch (error) {
    console.error("Password sign-in failed", error);
    return fail(t.failed);
  }
  if (result.kind === "wrong") return fail(t.wrong);
  if (result.kind === "locked") return fail(t.locked);
  if (result.kind === "disabled") return fail(t.disabled);
  await openSession(result.user);
  const asked = field(form, "next");
  const home = landingFor(result.user.roles, result.user.mustChangePassword === true);
  redirect(asked === "" || result.user.mustChangePassword === true ? home : safeNext(asked));
}

export async function signUpAction(_s: ActionState, form: FormData): Promise<ActionState> {
  const locale = await requestLocale();
  const t = passwordText(locale);
  const db = database();
  if (db === null) return fail(t.failed);
  const password = field(form, "password");
  if (password !== field(form, "confirm")) return fail(t.mismatch);
  let result;
  try {
    result = await signUpWithPassword(db, {
      email: field(form, "email"),
      name: field(form, "name"),
      password,
    });
  } catch (error) {
    if (error instanceof DomainError || (error as Error).name === "DomainError") {
      return fail((error as Error).message.includes("name") ? t.needName : t.invalidEmail);
    }
    console.error("Sign-up failed", error);
    return fail(t.failed);
  }
  if (result.kind === "exists") return fail(t.exists);
  if (result.kind === "weak") return fail(t.problems[result.problem]);
  if (mailConfigured()) await mailVerify(locale, result.user.email, result.verifyToken);
  await openSession(result.user);
  redirect("/account");
}

export async function forgotPasswordAction(_s: ActionState, form: FormData): Promise<ActionState> {
  const locale = await requestLocale();
  const t = passwordText(locale);
  const db = database();
  if (db === null) return fail(t.failed);
  if (!mailConfigured()) return fail(t.mailOff);
  try {
    const found = await requestPasswordReset(db, field(form, "email"));
    if (found !== null) {
      const link = `${await siteOrigin()}/reset-password?token=${encodeURIComponent(found.token)}`;
      await sendMail(
        found.user.email,
        t.mailSubjectReset,
        `${t.mailResetBody}\n\n${link}\n\n${t.mailIgnore}\n`,
      );
    }
  } catch (error) {
    console.error("Password reset request failed", error);
    return fail(t.failed);
  }
  // The same answer whether or not the address has an account.
  return { ok: true, message: t.forgotSent };
}

export async function resetPasswordAction(_s: ActionState, form: FormData): Promise<ActionState> {
  const t = passwordText(await requestLocale());
  const db = database();
  if (db === null) return fail(t.failed);
  const password = field(form, "password");
  if (password !== field(form, "confirm")) return fail(t.mismatch);
  let result;
  try {
    result = await resetPassword(db, field(form, "token"), password);
  } catch (error) {
    console.error("Password reset failed", error);
    return fail(t.failed);
  }
  if (result.kind === "bad_link") return fail(t.badLink);
  if (result.kind === "weak") return fail(t.problems[result.problem]);
  redirect("/sign-in?notice=reset");
}

export async function verifyEmailAction(_s: ActionState, form: FormData): Promise<ActionState> {
  const t = passwordText(await requestLocale());
  const db = database();
  if (db === null) return fail(t.failed);
  try {
    const user = await verifyEmail(db, field(form, "token"));
    if (user === null) return fail(t.badLink);
  } catch (error) {
    console.error("Email confirmation failed", error);
    return fail(t.failed);
  }
  revalidatePath("/account");
  return { ok: true, message: t.verifyDone };
}

export async function resendVerifyAction(): Promise<ActionState> {
  const locale = await requestLocale();
  const t = passwordText(locale);
  const account = await sessionAccount();
  const db = database();
  if (account === null || db === null) return fail(t.failed);
  if (!mailConfigured()) return fail(t.mailOff);
  const token = await newVerifyToken(db, account);
  if (token === null) return { ok: true, message: t.alreadyConfirmed };
  const sent = await mailVerify(locale, account.email, token);
  return sent ? { ok: true, message: t.resent } : fail(t.failed);
}

export async function changePasswordAction(_s: ActionState, form: FormData): Promise<ActionState> {
  const t = passwordText(await requestLocale());
  const account = await sessionAccount();
  const db = database();
  if (account === null || db === null) return fail(t.failed);
  const next = field(form, "password");
  if (next !== field(form, "confirm")) return fail(t.mismatch);
  let result;
  try {
    result = await changePassword(db, account, field(form, "current"), next);
  } catch (error) {
    console.error("Password change failed", error);
    return fail(t.failed);
  }
  if (result.kind === "wrong_current") return fail(t.wrongCurrent);
  if (result.kind === "weak") return fail(t.problems[result.problem]);
  if (result.kind === "unverified") return fail(t.needVerified);
  // Every session ended, this one too.
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/sign-in?notice=password");
}
