import { requireSignIn } from "@/lib/server/identity";
import type { Metadata } from "next";
import { Bot, Check } from "lucide-react";
import { ChatPanel } from "@/components/assistant/ChatPanel";
import { Card } from "@/components/ui/card";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Auditor assistant" };

const COVERS = [
  "A plot: its estimate, lower bound and why part is withheld",
  "A site: how often its bound held when it was left out",
  "The ledger: whether its chain of entries is intact",
  "Unit conversions, such as carbon to CO2",
  "How the method works, from written and cited passages",
] as const;

const RULES = [
  "Every figure comes from a read-only lookup",
  "Every claim cites the record or passage it used",
  "When the evidence is missing it says so instead of guessing",
  "It refuses to issue, change or retire a credit",
] as const;

interface Props {
  readonly searchParams: Promise<{ q?: string }>;
}

export default async function AssistantPage({ searchParams }: Props) {
  await requireSignIn("/assistant");
  const tr = tx(await requestLocale());
  const { q } = await searchParams;
  const question = q?.trim().slice(0, 500) ?? "";

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="h-[calc(100dvh-7.5rem)] min-h-[32rem] sm:h-[calc(100dvh-8.5rem)] gap-0 overflow-hidden p-0">
          <div className="flex items-center gap-3 border-b bg-sidebar px-5 py-3 text-sidebar-foreground">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-semibold">{tr("Auditor assistant")}</h1>
              <p className="text-xs opacity-90">
                {tr("Answers from the platform records, in English or Bangla")}
              </p>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <ChatPanel initial={question === "" ? null : question} />
          </div>
        </Card>

        <aside className="space-y-6">
          <Card className="gap-3 p-5">
            <h2 className="font-semibold">{tr("What it can answer")}</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {COVERS.map((c) => (
                <li key={c} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {tr(c)}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="gap-3 p-5">
            <h2 className="font-semibold">{tr("Ground rules")}</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {RULES.map((c) => (
                <li key={c} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {tr(c)}
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
