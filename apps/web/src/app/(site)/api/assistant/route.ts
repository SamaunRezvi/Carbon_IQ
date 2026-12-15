import { isSignedIn } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import { MAX_QUESTION, reply } from "@/lib/assistant-reply";

export async function POST(request: Request): Promise<Response> {
  if (!(await isSignedIn()))
    return Response.json({ error: "Sign in to ask the assistant." }, { status: 401 });
  let question: unknown;
  try {
    ({ question } = (await request.json()) as { question?: unknown });
  } catch {
    return Response.json({ error: "Send JSON with a question." }, { status: 400 });
  }
  if (typeof question !== "string" || question.trim() === "") {
    return Response.json({ error: "The question is empty." }, { status: 400 });
  }
  if (question.length > MAX_QUESTION) {
    return Response.json(
      { error: `Keep the question under ${String(MAX_QUESTION)} characters.` },
      { status: 413 },
    );
  }
  return Response.json(reply(question, await requestLocale()));
}
