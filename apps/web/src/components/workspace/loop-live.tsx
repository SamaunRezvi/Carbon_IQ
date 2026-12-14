"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Reloads the page data every few seconds so a step done by someone else shows up on its own. */
export function LiveRefresh({ seconds = 8 }: { readonly seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => {
      window.clearInterval(id);
    };
  }, [router, seconds]);
  return null;
}

/** Time left before a talk ends by itself, counted down every second. */
export function Countdown({
  until,
  label,
  over,
}: {
  readonly until: string;
  readonly label: string;
  readonly over: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, []);
  if (now === null) return null;
  const left = Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000));
  const clock = `${String(Math.floor(left / 60))}:${String(left % 60).padStart(2, "0")}`;
  return (
    <span className="font-mono text-sm tabular-nums text-muted-foreground">
      {left === 0 ? over : `${label} ${clock}`}
    </span>
  );
}
