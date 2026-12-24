import { isSignedIn } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import { takeAssistantQuota } from "@carbon-iq/db";
import { dailyLimit } from "@/lib/assistant-llm";
import { MAX_QUESTION, replyWithModel } from "@/lib/assistant-reply";
import { database } from "@/lib/server/db";
import { sessionAccount } from "@/lib/server/session";

// A question and three earlier ones fit easily; a far larger body is not a chat message.
const MAX_BYTES = 16 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (!(await isSignedIn()))
    return Response.json({ error: "Sign in to ask the assistant." }, { status: 401 });
  let question: unknown;
  let history: unknown;
  try {
    const body = await request.text();
    if (body.length > MAX_BYTES)
      return Response.json({ error: "The message is too long." }, { status: 413 });
    ({ question, history } = JSON.parse(body) as {
      question?: unknown;
      history?: unknown;
    });
  } catch {
    return Response.json({ error: "Send JSON with a question." }, { status: 400 });
  }
  if (typeof question !== "string" || question.trim() === "") {
    return Response.json({ error: "The question is empty." }, { status: 400 });
  }
  if (question.length > MAX_QUESTION) {
    return Response.json({ error: "Keep the question under 500 characters." }, { status: 413 });
  }
  const account = await sessionAccount();
  const db = database();
  const allow = async (): Promise<boolean> => {
    // Without a database or a signed-in account (local testing) there is nothing to count.
    if (db === null || account === null) return true;
    try {
      return (await takeAssistantQuota(db, account.id, dailyLimit())).allowed;
    } catch {
      // The count table may not exist yet; the model is then not used rather than left unlimited.
      return false;
    }
  };
  const earlier = Array.isArray(history)
    ? history.slice(-3).filter((h): h is string => typeof h === "string" && h.trim() !== "")
    : [];
  return Response.json(
    await replyWithModel(
      question,
      await requestLocale(),
      allow,
      undefined,
      earlier,
      undefined,
      account === null ? null : { name: account.name, roles: account.roles },
    ),
  );
}
