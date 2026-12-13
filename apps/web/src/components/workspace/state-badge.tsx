import type { UnitStatus } from "@carbon-iq/core";
import { Badge } from "@/components/ui/badge";
import type { Locale } from "@/lib/i18n";
import { tx } from "@/lib/messages/workspace";

const LABEL: Record<UnitStatus, string> = {
  proposed: "Proposed",
  validated: "Validated",
  verified: "Verified",
  issued: "Issued",
  authorized: "Authorized",
  retired: "Retired",
  rejected: "Rejected",
};

const TONE: Record<UnitStatus, string> = {
  proposed: "border-slate-200 bg-slate-50 text-slate-700",
  validated: "border-sky-200 bg-sky-50 text-sky-800",
  verified: "border-emerald-200 bg-emerald-50 text-emerald-800",
  issued: "border-emerald-300 bg-emerald-100 text-emerald-900",
  authorized: "border-violet-200 bg-violet-50 text-violet-800",
  retired: "border-zinc-300 bg-zinc-100 text-zinc-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
};

export function StateBadge({
  state,
  label,
  locale = "en",
}: {
  readonly state: UnitStatus;
  readonly locale?: Locale;
  /** A name in another language; the English name is used when it is left out. */
  readonly label?: string;
}) {
  return (
    <Badge variant="outline" className={TONE[state]}>
      {label ?? tx(locale)(LABEL[state])}
    </Badge>
  );
}

export function LedgerBadge({
  ledger,
  locale = "en",
}: {
  readonly ledger: "main" | "sandbox";
  readonly locale?: Locale;
}) {
  const tr = tx(locale);
  return (
    <Badge
      variant="outline"
      className={ledger === "main" ? "" : "border-dashed text-muted-foreground"}
    >
      {ledger === "main" ? tr("Main ledger") : tr("Sandbox")}
    </Badge>
  );
}
