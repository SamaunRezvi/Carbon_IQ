import { isLocale } from "@/lib/i18n";
import type { Pending } from "./google";

/**
 * Where Google sends the person back. AUTH_ORIGIN fixes it when the site is reached under more
 * than one address; otherwise it is the address the request came in on. Google accepts only
 * the redirect addresses registered for the OAuth client.
 */
export function callbackUrl(request: Request): string {
  const fixed = process.env.AUTH_ORIGIN?.trim() ?? "";
  const origin = fixed === "" ? new URL(request.url).origin : fixed;
  return `${origin.replace(/\/$/, "")}/api/auth/google/callback`;
}

export const encodePending = (p: Pending): string =>
  Buffer.from(JSON.stringify(p), "utf8").toString("base64url");

export function decodePending(value: string | undefined): Pending | null {
  if (value === undefined || value === "") return null;
  try {
    const p = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    return typeof p.state === "string" &&
      typeof p.nonce === "string" &&
      typeof p.verifier === "string" &&
      typeof p.next === "string"
      ? { state: p.state, nonce: p.nonce, verifier: p.verifier, next: p.next }
      : null;
  } catch {
    return null;
  }
}

/** The sign-in page with a reason, in the language the person was reading. */
export function signInWith(request: Request, error: string, lang?: string): URL {
  const url = new URL("/sign-in", request.url);
  url.searchParams.set("error", error);
  if (isLocale(lang)) url.searchParams.set("lang", lang);
  return url;
}
