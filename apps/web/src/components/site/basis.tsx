"use client";

import type { LucideIcon } from "lucide-react";
import { BadgeCheck, CircleDashed, Gauge, PencilLine, Sigma, Spline } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useTr } from "@/components/i18n/tr-provider";

const whole = (v: number): string => Math.round(v).toLocaleString("en");

export type Basis = "Measured" | "Estimated" | "Simulated" | "Drawn" | "Entered" | "Indicative";

const BASIS: Record<Basis, { icon: LucideIcon; cls: string }> = {
  Measured: { icon: BadgeCheck, cls: "border-emerald-200 bg-emerald-100 text-emerald-700" },
  Estimated: { icon: Sigma, cls: "border-amber-200 bg-amber-100 text-amber-800" },
  Simulated: { icon: Spline, cls: "border-violet-200 bg-violet-100 text-violet-700" },
  Drawn: { icon: CircleDashed, cls: "border-dashed border-slate-300 bg-slate-50 text-slate-600" },
  Entered: { icon: PencilLine, cls: "border-sky-200 bg-sky-50 text-sky-800" },
  Indicative: { icon: Gauge, cls: "border-dashed border-amber-300 bg-amber-50 text-amber-800" },
};

/** Says how a figure was obtained. The word carries the meaning, colour and icon only help. */
export function BasisBadge({ basis }: { readonly basis: Basis }) {
  const tr = useTr();
  const { icon: Icon, cls } = BASIS[basis];
  return (
    <Badge variant="outline" className={cls}>
      <Icon />
      {tr(basis)}
    </Badge>
  );
}

/** The estimate against the part a credit could use, with the withheld part in a plain sand colour. */
export function Split({
  estimate,
  lower,
  label,
  keptAs = "creditable",
  withheldAs = "withheld",
}: {
  readonly estimate: number;
  readonly lower: number;
  readonly label: string;
  /** What the kept part is called; a plot nobody surveyed is never "creditable". */
  readonly keptAs?: string;
  /** What the withheld part is called. */
  readonly withheldAs?: string;
}) {
  const tr = useTr();
  const kept = estimate === 0 ? 0 : Math.min(1, lower / estimate);
  return (
    <figure className="space-y-2" aria-label={label}>
      <div className="flex h-3 overflow-hidden rounded-full border bg-muted">
        <span className="bg-primary" style={{ width: `${(kept * 100).toFixed(2)}%` }} />
        <span className="flex-1" style={{ background: "oklch(0.8 0.07 80)" }} />
      </div>
      <figcaption className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span>
          <b className="text-foreground">{whole(lower)}</b> {tr(keptAs)} ({(kept * 100).toFixed(1)}
          %)
        </span>
        <span>
          <b className="text-foreground">{whole(estimate - lower)}</b> {tr(withheldAs)} (
          {((1 - kept) * 100).toFixed(1)}%)
        </span>
      </figcaption>
    </figure>
  );
}
