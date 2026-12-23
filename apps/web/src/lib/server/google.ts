import { createHash, randomBytes } from "node:crypto";
import type { GoogleClaims } from "@carbon-iq/db";

/**
 * Google sign-in with OpenID Connect: the authorization code flow with PKCE, a state value
 * against forged callbacks and a nonce against replayed ID tokens. The ID token comes straight
 * from Google's token endpoint over TLS, so its issuer, audience, expiry and nonce are checked
 * but its signature is not (OpenID Connect Core 1.0, section 3.1.3.7, item 6).
 */

export const GOOGLE_AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
// Allowance for clock difference between this server and Google.
const SKEW_SECONDS = 120;

export interface GoogleConfig {
  readonly clientId: string;
  readonly clientSecret: string;
}

/** The OAuth client from the environment, or null when sign-in is not set up. */
export function googleConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): GoogleConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  return clientId === "" || clientSecret === "" ? null : { clientId, clientSecret };
}

/** Addresses that become administrators on their first sign-in, from ADMIN_EMAILS. */
export function adminEmails(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string[] {
  return (env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim())
    .filter((e) => e !== "");
}

const random = (): string => randomBytes(32).toString("base64url");

/** What is kept in a short-lived cookie between leaving for Google and coming back. */
export interface Pending {
  readonly state: string;
  readonly nonce: string;
  readonly verifier: string;
  readonly next: string;
}

export function newPending(next: string | null): Pending {
  return { state: random(), nonce: random(), verifier: random(), next: safeNext(next) };
}

/** Only a path on this site may follow sign-in, never another origin. */
export function safeNext(next: string | null | undefined): string {
  if (next === null || next === undefined) return "/account";
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/account";
  // Browsers drop tabs and line breaks from a link, so "/\t/host" would become "//host".
  for (let i = 0; i < next.length; i += 1) {
    const code = next.charCodeAt(i);
    if (code < 0x21 || code === 0x7f || /\s/.test(next.charAt(i))) return "/account";
  }
  return next;
}

export function challenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function authorizeUrl(config: GoogleConfig, redirectUri: string, p: Pending): string {
  const url = new URL(GOOGLE_AUTHORIZE);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: p.state,
    nonce: p.nonce,
    code_challenge: challenge(p.verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

export class SignInError extends Error {
  constructor(readonly code: "state" | "exchange" | "token") {
    super(code);
  }
}

/** Trades the code for an ID token and returns its checked claims. */
export async function finishSignIn(
  config: GoogleConfig,
  redirectUri: string,
  pending: Pending,
  query: { readonly code: string | null; readonly state: string | null },
  fetcher: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<GoogleClaims> {
  if (query.code === null || query.state === null || query.state !== pending.state)
    throw new SignInError("state");
  const response = await fetcher(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: query.code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: pending.verifier,
    }).toString(),
  });
  if (!response.ok) throw new SignInError("exchange");
  const body = (await response.json()) as { id_token?: unknown };
  if (typeof body.id_token !== "string") throw new SignInError("exchange");
  return checkIdToken(body.id_token, config.clientId, pending.nonce, now);
}

/** Reads an ID token's claims and checks issuer, audience, expiry and nonce. */
export function checkIdToken(
  idToken: string,
  clientId: string,
  nonce: string,
  now: Date,
): GoogleClaims {
  const part = idToken.split(".")[1];
  if (part === undefined) throw new SignInError("token");
  let c: Record<string, unknown>;
  try {
    c = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    throw new SignInError("token");
  }
  const seconds = now.getTime() / 1000;
  const audience = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (
    typeof c.iss !== "string" ||
    !ISSUERS.has(c.iss) ||
    !audience.includes(clientId) ||
    (Array.isArray(c.aud) && c.azp !== clientId) ||
    typeof c.exp !== "number" ||
    c.exp + SKEW_SECONDS < seconds ||
    (typeof c.iat === "number" && c.iat - SKEW_SECONDS > seconds) ||
    c.nonce !== nonce ||
    typeof c.sub !== "string" ||
    c.sub === "" ||
    typeof c.email !== "string"
  )
    throw new SignInError("token");
  return {
    subject: c.sub,
    email: c.email,
    emailVerified: c.email_verified === true || c.email_verified === "true",
    name: typeof c.name === "string" ? c.name : "",
    picture: typeof c.picture === "string" ? c.picture : "",
  };
}
