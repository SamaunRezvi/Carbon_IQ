import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

export { BasisBadge, Split, type Basis } from "./basis";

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
