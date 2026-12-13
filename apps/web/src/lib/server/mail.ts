import { headers } from "next/headers";

/**
 * Email goes out through Resend when RESEND_API_KEY and MAIL_FROM are set. Without them nothing is
 * sent and the pages say so, so nobody waits for a message that will not come.
 */
export function mailConfigured(): boolean {
  return (
    (process.env.RESEND_API_KEY?.trim() ?? "") !== "" &&
    (process.env.MAIL_FROM?.trim() ?? "") !== ""
  );
}

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.MAIL_FROM?.trim() ?? "";
  if (key === "" || from === "") return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** The address of this site, for links in an email. AUTH_ORIGIN wins when it is set. */
export async function siteOrigin(): Promise<string> {
  const fixed = process.env.AUTH_ORIGIN?.trim() ?? "";
  if (fixed !== "") return fixed.replace(/\/$/, "");
  const head = await headers();
  const host = head.get("x-forwarded-host") ?? head.get("host") ?? "localhost:3000";
  const proto = head.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
