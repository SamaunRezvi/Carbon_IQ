import type { LucideIcon } from "lucide-react";
import { BadgeCheck, CircleDashed, Gauge, PencilLine, Sigma, Spline } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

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
  const { icon: Icon, cls } = BASIS[basis];
  return (
    <Badge variant="outline" className={cls}>
      <Icon />
      {basis}
    </Badge>
  );
}

/** The estimate against the part a credit could use. The withheld part is hatched. */
export function Split({
  estimate,
  lower,
  label,
  keptAs = "creditable",
}: {
  readonly estimate: number;
  readonly lower: number;
  readonly label: string;
  /** What the kept part is called; a plot nobody surveyed is never "creditable". */
  readonly keptAs?: string;
}) {
  const kept = estimate === 0 ? 0 : Math.min(1, lower / estimate);
  return (
    <figure className="space-y-2" aria-label={label}>
      <div className="flex h-3 overflow-hidden rounded-full border bg-muted">
        <span className="bg-primary" style={{ width: `${(kept * 100).toFixed(2)}%` }} />
        <span
          className="flex-1"
          style={{
            background:
              "repeating-linear-gradient(135deg, oklch(0.76 0.08 80) 0 4px, var(--withheld) 4px 8px)",
          }}
        />
      </div>
      <figcaption className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span>
          <b className="text-foreground">{whole(lower)}</b> {keptAs} ({(kept * 100).toFixed(1)}%)
        </span>
        <span>
          <b className="text-foreground">{whole(estimate - lower)}</b> withheld (
          {((1 - kept) * 100).toFixed(1)}%)
        </span>
      </figcaption>
    </figure>
  );
}

export function StatsCard({
  label,
  value,
  icon: Icon,
}: {
  readonly label: string;
  readonly value: string;
  readonly icon: LucideIcon;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 p-6 text-center">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-6 w-6" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <p className="truncate text-2xl font-bold">{value}</p>
      </div>
    </Card>
  );
}

export function EmptyState({
  title,
  children,
}: {
  readonly title: string;
  readonly children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-xl text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
