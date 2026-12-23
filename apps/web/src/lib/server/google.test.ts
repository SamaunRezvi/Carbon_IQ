import { describe, expect, it } from "vitest";
import {
  SignInError,
  adminEmails,
  authorizeUrl,
  challenge,
  checkIdToken,
  finishSignIn,
  googleConfig,
  newPending,
  safeNext,
} from "./google";

const CONFIG = { clientId: "client-1", clientSecret: "secret-1" };
const NOW = new Date("2026-12-14T10:00:00Z");
const seconds = NOW.getTime() / 1000;

function token(claims: Record<string, unknown>): string {
  const part = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${part({ alg: "RS256" })}.${part(claims)}.sig`;
}

const good = (nonce: string, extra: Record<string, unknown> = {}) => ({
  iss: "https://accounts.google.com",
  aud: "client-1",
  sub: "1234",
  email: "someone@auth-test.invalid",
  email_verified: true,
  name: "Some One",
  iat: seconds - 5,
  exp: seconds + 3000,
  nonce,
  ...extra,
});

describe("google sign-in helpers", () => {
  it("builds an address with PKCE, state and nonce", () => {
    const p = newPending("/dashboard/landowner");
    const url = new URL(authorizeUrl(CONFIG, "https://site.invalid/api/auth/google/callback", p));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("code_challenge")).toBe(challenge(p.verifier));
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("state")).toBe(p.state);
    expect(url.searchParams.get("nonce")).toBe(p.nonce);
    expect(url.searchParams.get("scope")).toBe("openid email profile");
  });

  it("matches the PKCE example in RFC 7636", () => {
    expect(challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });

  it("only goes on to a path on this site", () => {
    expect(safeNext("/dashboard/auditor")).toBe("/dashboard/auditor");
    for (const bad of [
      "https://evil.invalid",
      "//evil.invalid",
      "/\\evil.invalid",
      "/\t/evil.invalid",
      "/\n/evil.invalid",
      "/ /evil.invalid",
      "evil",
      "",
    ])
      expect(safeNext(bad)).toBe("/account");
    expect(safeNext(null)).toBe("/account");
  });

  it("reads configuration and the administrator list from the environment", () => {
    expect(googleConfig({})).toBeNull();
    expect(googleConfig({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: " " })).toBeNull();
    expect(googleConfig({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b" })).toEqual({
      clientId: "a",
      clientSecret: "b",
    });
    expect(adminEmails({ ADMIN_EMAILS: " a@x.invalid, ,b@x.invalid " })).toEqual([
      "a@x.invalid",
      "b@x.invalid",
    ]);
    expect(adminEmails({})).toEqual([]);
  });

  it("accepts a good ID token and refuses a wrong issuer, audience, nonce or time", () => {
    const claims = checkIdToken(token(good("n1")), "client-1", "n1", NOW);
    expect(claims).toEqual({
      subject: "1234",
      email: "someone@auth-test.invalid",
      emailVerified: true,
      name: "Some One",
      picture: "",
    });
    const bad =
      (extra: Record<string, unknown>, nonce = "n1") =>
      () =>
        checkIdToken(token(good("n1", extra)), "client-1", nonce, NOW);
    expect(bad({ iss: "https://evil.invalid" })).toThrow(SignInError);
    expect(bad({ aud: "other-client" })).toThrow(SignInError);
    expect(bad({}, "different")).toThrow(SignInError);
    expect(bad({ exp: seconds - 1000 })).toThrow(SignInError);
    expect(bad({ iat: seconds + 1000 })).toThrow(SignInError);
    expect(bad({ sub: "" })).toThrow(SignInError);
    expect(() => checkIdToken("not-a-token", "client-1", "n1", NOW)).toThrow(SignInError);
  });

  it("finishes the exchange with the verifier, and refuses a wrong state", async () => {
    const p = newPending("/account");
    let sent = "";
    const fetcher = ((_url: string, init: { body: string }) => {
      sent = init.body;
      return Promise.resolve(
        new Response(JSON.stringify({ id_token: token(good(p.nonce)) }), { status: 200 }),
      );
    }) as unknown as typeof fetch;
    const claims = await finishSignIn(
      CONFIG,
      "https://site.invalid/cb",
      p,
      { code: "abc", state: p.state },
      fetcher,
      NOW,
    );
    expect(claims.subject).toBe("1234");
    const form = new URLSearchParams(sent);
    expect(form.get("code_verifier")).toBe(p.verifier);
    expect(form.get("grant_type")).toBe("authorization_code");

    await expect(
      finishSignIn(
        CONFIG,
        "https://site.invalid/cb",
        p,
        { code: "abc", state: "wrong" },
        fetcher,
        NOW,
      ),
    ).rejects.toThrow(SignInError);
    const refused = (() =>
      Promise.resolve(new Response("no", { status: 400 }))) as unknown as typeof fetch;
    await expect(
      finishSignIn(
        CONFIG,
        "https://site.invalid/cb",
        p,
        { code: "abc", state: p.state },
        refused,
        NOW,
      ),
    ).rejects.toThrow(SignInError);
  });
});
