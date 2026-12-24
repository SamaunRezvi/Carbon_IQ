"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTr } from "@/components/i18n/tr-provider";

/** Asks for a short written summary of the figures in this report. Not printed unless asked. */
export function ReportDraft() {
  const tr = useTr();
  const [state, setState] = useState<{ text: string; facts: string[] } | string | null>(null);
  const [busy, setBusy] = useState(false);

  const draft = async (): Promise<void> => {
    setBusy(true);
    try {
      const response = await fetch("/api/report-summary", { method: "POST" });
      const body = (await response.json()) as { text?: string; facts?: string[]; error?: string };
      setState(
        response.ok && body.text !== undefined
          ? { text: body.text, facts: body.facts ?? [] }
          : (body.error ?? "No draft."),
      );
    } catch {
      setState("No connection to the server.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-2 print:hidden">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">{tr("Draft summary")}</h2>
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => {
            void draft();
          }}
        >
          <Sparkles /> {busy ? tr("Writing") : tr("Draft with the language model")}
        </Button>
      </div>
      {state === null && (
        <p className="text-sm text-muted-foreground">
          {tr(
            "A language model writes a few sentences from the figures in this report. Any number it writes that is not among those figures makes the draft be thrown away. Read it before you use it.",
          )}
        </p>
      )}
      {typeof state === "string" && <p className="text-sm text-destructive">{tr(state)}</p>}
      {state !== null && typeof state !== "string" && (
        <div className="space-y-2">
          <p className="whitespace-pre-line rounded-lg border bg-card p-4 text-sm">{state.text}</p>
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">{tr("Figures the draft was given")}</summary>
            <ul className="mt-1 list-disc pl-5">
              {state.facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </section>
  );
}
