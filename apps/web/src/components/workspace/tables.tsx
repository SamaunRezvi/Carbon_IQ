import Link from "next/link";
import type { UnitSummary } from "@carbon-iq/db";
import { EmptyState } from "@/components/site/bits";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Locale } from "@/lib/i18n";
import { tx } from "@/lib/messages/workspace";
import { LedgerBadge, StateBadge } from "./state-badge";

export const fmt = (v: number, digits = 0): string =>
  v.toLocaleString("en", { maximumFractionDigits: digits, minimumFractionDigits: digits });

export const day = (iso: string): string => iso.slice(0, 10);

export const quantityText = (u: Pick<UnitSummary, "quantity" | "unit">): string =>
  u.unit === "tCO2e" ? `${fmt(u.quantity, 2)} tCO2e` : `${fmt(u.quantity)} index`;

/** Units with their state, quantity and a link to the evidence. */
export function UnitTable({
  units,
  role,
  empty,
  locale = "en",
}: {
  readonly locale?: Locale;
  readonly units: readonly UnitSummary[];
  readonly role: string;
  readonly empty: string;
}) {
  const tr = tx(locale);
  if (units.length === 0) return <EmptyState title={tr("No units")}>{empty}</EmptyState>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{tr("Unit")}</TableHead>
          <TableHead>{tr("Plot")}</TableHead>
          <TableHead>{tr("State")}</TableHead>
          <TableHead className="text-right">{tr("Quantity")}</TableHead>
          <TableHead>{tr("Ledger")}</TableHead>
          <TableHead>{tr("Updated")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {units.map((u) => (
          <TableRow key={u.code}>
            <TableCell>
              <Link
                href={`/dashboard/${role}/units/${u.code}`}
                className="font-mono font-medium text-primary hover:underline"
              >
                {u.code}
              </Link>
            </TableCell>
            <TableCell>
              <span className="font-mono">{u.plotCode}</span>{" "}
              <span className="text-muted-foreground">{u.site}</span>
            </TableCell>
            <TableCell>
              <StateBadge state={u.state} locale={locale} />
            </TableCell>
            <TableCell className="text-right">{quantityText(u)}</TableCell>
            <TableCell>
              <LedgerBadge ledger={u.ledger} locale={locale} />
            </TableCell>
            <TableCell>{day(u.updatedAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export const unitOptions = (units: readonly UnitSummary[]) =>
  units.map((u) => ({ value: u.code, label: `${u.code} (${u.plotCode}, ${quantityText(u)})` }));
