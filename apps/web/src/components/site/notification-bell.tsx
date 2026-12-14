"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { NoticesView, NoticeView } from "@/lib/server/notices";

/** How often the bell asks for news while the page is open and visible. */
const POLL_MS = 8_000;

export interface BellWords {
  readonly title: string;
  readonly empty: string;
  readonly markAll: string;
  readonly unread: string;
}

function ago(iso: string, locale: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const abs = Math.abs(seconds);
  if (abs < 60) return rtf.format(Math.round(seconds / 1), "second");
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), "hour");
  return rtf.format(Math.round(seconds / 86400), "day");
}

/** The bell. It shows only the signed-in person's own notices, asked for fresh every few seconds. */
export function NotificationBell({
  initial,
  words,
  locale,
}: {
  readonly initial: NoticesView;
  readonly words: BellWords;
  readonly locale: string;
}) {
  const [view, setView] = useState<NoticesView>(initial);
  const busy = useRef(false);
  // While a "mark as read" is on its way, a poll must not bring back the old unread state.
  const marking = useRef(0);
  const path = usePathname();

  // The page was rendered again on the server with newer notices: take them.
  useEffect(() => {
    setView(initial);
  }, [initial]);

  const call = useCallback(async () => {
    if (busy.current || marking.current > 0) return;
    busy.current = true;
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (response.ok && marking.current === 0) setView((await response.json()) as NoticesView);
    } catch {
      // Offline for a moment: keep what is shown and try again at the next tick.
    } finally {
      busy.current = false;
    }
  }, []);

  /** Marks at once on screen, then tells the server. A click on a notice never waits for a poll. */
  const mark = useCallback(async (body: { ids: string[] } | { all: true }) => {
    setView((v) => {
      const ids = "ids" in body ? new Set(body.ids) : null;
      const items = v.items.map((n) => (ids === null || ids.has(n.id) ? { ...n, read: true } : n));
      return { items, unread: items.filter((n) => !n.read).length };
    });
    marking.current += 1;
    try {
      const response = await fetch("/api/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        // The page may change right after the click; the request must still finish.
        keepalive: true,
      });
      if (response.ok) setView((await response.json()) as NoticesView);
    } catch {
      // The next poll shows the true state.
    } finally {
      marking.current -= 1;
    }
  }, []);

  useEffect(() => {
    const tick = (): void => {
      if (document.visibilityState === "visible") void call();
    };
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [call]);

  // Moving to another page is a good moment to ask again.
  useEffect(() => {
    void call();
  }, [path, call]);

  const label = `${words.title}${view.unread > 0 ? `, ${String(view.unread)} ${words.unread}` : ""}`;
  const open = (n: NoticeView): void => {
    if (!n.read) void mark({ ids: [n.id] });
  };

  return (
    <DropdownMenu modal={false} onOpenChange={(isOpen) => isOpen && void call()}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="relative flex h-10 w-10 items-center justify-center rounded-full outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {view.unread > 0 && (
            <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[0.85rem] leading-none font-semibold text-white">
              {view.unread > 9 ? "9+" : view.unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[22rem] max-w-[calc(100vw-1.5rem)] p-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <p className="text-sm font-semibold">{words.title}</p>
          {view.unread > 0 && (
            <button
              type="button"
              className="text-xs font-medium text-primary underline-offset-2 hover:underline"
              onClick={() => void mark({ all: true })}
            >
              {words.markAll}
            </button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto" aria-live="polite">
          {view.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">{words.empty}</p>
          ) : (
            view.items.map((n) => (
              <DropdownMenuItem
                key={n.id}
                asChild
                className="items-start gap-3 rounded-none border-b px-4 py-3 last:border-b-0"
              >
                <Link
                  href={n.link}
                  onClick={() => {
                    open(n);
                  }}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-primary"}`}
                  />
                  <span className="min-w-0 space-y-1">
                    <span className={`block text-sm ${n.read ? "" : "font-medium"}`}>{n.text}</span>
                    <span className="block text-xs text-muted-foreground">{ago(n.at, locale)}</span>
                  </span>
                </Link>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
