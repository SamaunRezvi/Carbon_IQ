"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Bot, Leaf, MessageCircle, Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ChatPanel } from "./ChatPanel";
import { useTr } from "@/components/i18n/tr-provider";

// Pages where a floating button would sit on top of the page's own controls.
const HIDDEN = ["/assistant", "/map"];

export function ChatLauncher() {
  const tr = useTr();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  if (HIDDEN.includes(path)) return null;
  const raised = path === "/twin";

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label={tr("Auditor assistant")}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-background shadow-2xl sm:inset-auto sm:right-5 sm:bottom-24 sm:h-[36rem] sm:max-h-[calc(100dvh-8rem)] sm:w-[25rem] sm:rounded-2xl sm:border"
        >
          <div className="flex items-center gap-3 bg-sidebar px-4 py-3 text-sidebar-foreground">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
              <Bot className="h-4 w-4" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-semibold">{tr("Auditor assistant")}</p>
              <p className="text-xs opacity-90">{tr("Answers from the platform records")}</p>
            </div>
            <Link
              href="/assistant"
              title={tr("Open the full assistant page")}
              aria-label={tr("Open the full assistant page")}
              className="rounded-md p-1.5 hover:bg-white/10"
              onClick={() => {
                setOpen(false);
              }}
            >
              <Maximize2 className="h-4 w-4" />
            </Link>
            <button
              type="button"
              aria-label={tr("Close the assistant")}
              className="rounded-md p-1.5 hover:bg-white/10"
              onClick={() => {
                setOpen(false);
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <ChatPanel compact />
          </div>
        </div>
      )}
      <button
        type="button"
        aria-label={open ? tr("Close the assistant") : tr("Ask the assistant")}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
        className={cn(
          "fixed right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-primary/20 transition-transform hover:scale-105 max-sm:right-4",
          raised ? "bottom-20 lg:bottom-6" : "bottom-6",
          open && "max-sm:hidden",
        )}
      >
        {open ? (
          <X className="h-6 w-6" />
        ) : (
          <span className="relative grid h-8 w-8 place-items-center">
            <MessageCircle className="h-8 w-8" strokeWidth={1.6} />
            <Leaf className="absolute h-3.5 w-3.5 -translate-y-px" strokeWidth={2} />
          </span>
        )}
      </button>
    </>
  );
}
