"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Bot, ChevronDown, RotateCcw, ShieldAlert, ShieldQuestion } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Reply } from "@/lib/assistant-reply";
import { cn } from "@/lib/utils";
import { useTr } from "@/components/i18n/tr-provider";

export const EXAMPLES = [
  "২০ বছর পর ক্রেডিট কত হবে?",
  "Why is the credit lower than the estimate for WT1P3SP1?",
  "Is the ledger intact? Verify it.",
  "নিচের সীমা মানে কী?",
  "What is the credit forecast for Hatiya?",
  "How reliable is the bound at Mirsharai?",
  "Convert 10 tonnes of carbon to CO2",
  "Issue a credit for WT1P3SP1.",
] as const;

type Message =
  | { readonly id: number; readonly role: "user"; readonly text: string }
  | { readonly id: number; readonly role: "assistant"; readonly reply: Reply }
  | { readonly id: number; readonly role: "error"; readonly text: string };

const STORE = "carbon-iq-chat";
const OUTCOME = {
  answer: null,
  abstain: { label: "Not in the evidence", icon: ShieldQuestion },
  refuse: { label: "Refused", icon: ShieldAlert },
} as const;

/** Chat with the auditor assistant. The conversation is kept for this browser tab only. */
export function ChatPanel({
  compact = false,
  initial = null,
}: {
  readonly compact?: boolean;
  /** A question passed in the address, asked once when the panel opens. */
  readonly initial?: string | null;
}) {
  const tr = useTr();
  const [messages, setMessages] = useState<readonly Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const asked = useRef(false);
  // State updates are async, so a quick double press would pass the busy check twice.
  const sending = useRef(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORE);
      if (saved !== null) setMessages(JSON.parse(saved) as Message[]);
    } catch {
      // A broken or blocked store just means an empty conversation.
    }
    if (initial !== null && !asked.current) {
      asked.current = true;
      void send(initial);
    }
    // Runs once on mount; send reads the latest state through its setters.
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-40)));
    } catch {
      // Private windows can refuse storage; the chat still works without it.
    }
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = async (text: string): Promise<void> => {
    const question = text.trim();
    if (question === "" || busy || sending.current) return;
    sending.current = true;
    const id = Date.now();
    setMessages((m) => [...m, { id, role: "user", text: question }]);
    setDraft("");
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          question,
          history: messages.flatMap((m) => (m.role === "user" ? [m.text] : [])).slice(-3),
        }),
      });
      const body = (await response.json()) as Reply | { error: string };
      if (!response.ok || "error" in body) {
        const reason =
          "error" in body
            ? body.error
            : tr("The server answered {status}.", { status: String(response.status) });
        setMessages((m) => [...m, { id: id + 1, role: "error", text: reason }]);
      } else {
        setMessages((m) => [...m, { id: id + 1, role: "assistant", reply: body }]);
      }
    } catch {
      setMessages((m) => [
        ...m,
        { id: id + 1, role: "error", text: tr("No connection to the server. Try again.") },
      ]);
    } finally {
      sending.current = false;
      setBusy(false);
      input.current?.focus();
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={list} className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className={cn("mx-auto max-w-xl text-center", compact ? "pt-2" : "pt-10")}>
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
              <Bot className="h-6 w-6" />
            </div>
            <p className="font-semibold">
              {tr("Ask about a plot, a site, the ledger or the method")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {tr(
                "Every figure comes from a read-only lookup and every claim cites its record. When the evidence is missing, it says so.",
              )}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {EXAMPLES.slice(0, compact ? 4 : EXAMPLES.length).map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    void send(e);
                  }}
                  className="rounded-full border bg-background px-3 py-1.5 text-left text-xs hover:bg-muted"
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2 text-sm whitespace-pre-line text-primary-foreground">
                  {m.text}
                </p>
              </div>
            ) : m.role === "error" ? (
              <p
                key={m.id}
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {m.text}
              </p>
            ) : (
              <AssistantBubble key={m.id} reply={m.reply} />
            ),
          )
        )}
        {busy && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/10 text-primary">
              <Bot className="h-4 w-4" />
            </span>{" "}
            {tr("Searching")}{" "}
            <span className="flex gap-1" aria-hidden>
              {[0, 150, 300].map((d) => (
                <span
                  key={d}
                  className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground"
                  style={{ animationDelay: `${String(d)}ms` }}
                />
              ))}
            </span>
          </div>
        )}
      </div>

      <form
        className="border-t bg-background p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <div className="flex items-end gap-2 rounded-2xl border bg-background px-3 py-2 focus-within:ring-2 focus-within:ring-ring/40">
          <label htmlFor={compact ? "chat-compact" : "chat-page"} className="sr-only">
            {tr("Question")}
          </label>
          <textarea
            id={compact ? "chat-compact" : "chat-page"}
            ref={input}
            rows={1}
            value={draft}
            maxLength={500}
            onChange={(e) => {
              setDraft(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(draft);
              }
            }}
            placeholder={tr("Ask in English or Bangla")}
            className="max-h-32 min-h-6 flex-1 resize-none bg-transparent text-sm outline-none"
          />
          {messages.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title={tr("Start a new conversation")}
              aria-label={tr("Start a new conversation")}
              onClick={() => {
                setMessages([]);
              }}
            >
              <RotateCcw />
            </Button>
          )}
          <Button
            type="submit"
            size="icon"
            disabled={busy || draft.trim() === ""}
            aria-label={tr("Send")}
            className="rounded-full"
          >
            <ArrowUp />
          </Button>
        </div>
      </form>
    </div>
  );
}

function AssistantBubble({ reply }: { readonly reply: Reply }) {
  const tr = useTr();
  const flag = OUTCOME[reply.outcome];
  return (
    <div className="flex gap-2">
      <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <Bot className="h-4 w-4" />
      </span>
      <div className="max-w-[88%] space-y-2">
        <div className="rounded-2xl rounded-tl-md border bg-card px-4 py-3 text-sm shadow-xs">
          {flag !== null && (
            <Badge variant="outline" className="mb-2 border-amber-300 bg-amber-50 text-amber-800">
              <flag.icon /> {tr(flag.label)}
            </Badge>
          )}
          <p className="whitespace-pre-line">{reply.text}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {reply.engine === "rules"
              ? tr("Basic answer from cited lookups.")
              : reply.general
                ? tr("General explanation, not taken from the survey records.")
                : tr("Written by the language model from the cited lookups.")}
          </p>
          {reply.notice !== null && (
            <p className="mt-2 text-xs text-muted-foreground">
              {reply.notice === "limit"
                ? tr("You have used today's model replies. This is the basic answer.")
                : tr("The language model did not answer, so this is the basic answer.")}
            </p>
          )}
          {reply.blocked !== null && (
            <p className="mt-2 text-xs text-muted-foreground">
              {tr("A draft was blocked by the figure check: {blocked}.", {
                blocked: reply.blocked,
              })}
            </p>
          )}
        </div>
        {(reply.sources.length > 0 || reply.lookups.length > 0) && (
          <details className="group text-xs text-muted-foreground">
            <summary className="flex cursor-pointer list-none items-center gap-1 hover:text-foreground">
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />{" "}
              {tr("{length} cited, {length2} lookups", {
                length: reply.sources.length,
                length2: reply.lookups.length,
              })}
            </summary>
            <ul className="mt-2 space-y-1 border-l-2 pl-3">
              {reply.sources.map((s) => (
                <li key={s.id}>
                  <code className="font-mono text-foreground">{s.id}</code>
                  {s.source !== null && (
                    <>
                      {" "}
                      {s.source}.{" "}
                      {s.reviewed ? tr("Reviewed.") : tr("Not yet reviewed by a second person.")}
                    </>
                  )}
                </li>
              ))}
              {reply.lookups.map((l) => (
                <li key={`${l.tool}-${l.args}`}>
                  {tr("Lookup")} <code className="font-mono text-foreground">{l.tool}</code> (
                  {l.args}): {l.found ? "found" : "nothing found"}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
