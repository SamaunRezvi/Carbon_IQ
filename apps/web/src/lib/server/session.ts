import { sessionUser, type UserRecord } from "@carbon-iq/db";
import { cookies } from "next/headers";
import { cache } from "react";
import { database } from "./db";

/**
 * Cookie names carry the __Host- prefix: browsers then accept them only over HTTPS (localhost
 * counts), from this exact host, for the whole site, so another subdomain cannot plant one.
 */
export const SESSION_COOKIE = "__Host-c671_session";
export const PENDING_COOKIE = "__Host-c671_signin";

export const cookieBase = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;

/** The signed-in account for this request, or null. Read once per request. */
export const sessionAccount = cache(async (): Promise<UserRecord | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  if (token === "") return null;
  const db = database();
  if (db === null) return null;
  try {
    return await sessionUser(db, token);
  } catch (error) {
    // Before the sign-in tables exist, nobody is signed in.
    if ((error as { code?: string }).code === "42P01") return null;
    throw error;
  }
});
