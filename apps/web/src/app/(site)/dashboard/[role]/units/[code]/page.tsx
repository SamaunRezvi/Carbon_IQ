import { requireWorkspace } from "@/lib/server/identity";
import Link from "next/link";
import { notFound } from "next/navigation";
import { unitDetail } from "@carbon-iq/db";
import { Check, X } from "lucide-react";
import { Split } from "@/components/site/bits";
import { DatabaseNotice, Section } from "@/components/workspace/notices";
import { LedgerBadge, StateBadge } from "@/components/workspace/state-badge";
import { day, quantityText } from "@/components/workspace/tables";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { read } from "@/lib/server/db";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

import { isRole } from "@/lib/site-roles";

export const dynamic = "force-dynamic";

interface Props {
  readonly params: Promise<{ role: string; code: string }>;
}

interface ReportCheck {
  id: string;
  title: string;
  passed: boolean;
  blocking: boolean;
  detail: string;
}

export default async function UnitPage({ params }: Props) {
  const { role, code } = await params;
  if (!isRole(role)) notFound();
  await requireWorkspace(role);
  const locale = await requestLocale();
  const tr = tx(locale);
  const outcome = await read((db) => unitDetail(db, decodeURIComponent(code)));
  if (!outcome.ok) return <DatabaseNotice reason={outcome.reason} />;
  const unit = outcome.value;
  if (unit === null) notFound();
  const latest = unit.reports.at(-1);
  const checks = (latest?.report.checks ?? []) as unknown as ReportCheck[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link href={`/dashboard/${role}`} className="hover:underline">
              {tr("Workspace")}
            </Link>{" "}
            / Unit
          </p>
          <h1 className="font-mono text-2xl font-bold tracking-tight">{unit.code}</h1>
        </div>
        <div className="flex gap-2">
          <StateBadge state={unit.state} locale={locale} />
          <LedgerBadge ledger={unit.ledger} locale={locale} />
        </div>
      </div>
      <Section
        title={tr("Quantity")}
        note={tr("Plot {plot} at {site}{project}. Consent on record: {consent}.", {
          plot: unit.plotCode,
          site: unit.site,
          project:
            unit.projectCode === null ? "" : tr(", project {code}", { code: unit.projectCode }),
          consent: unit.consent.status,
        })}
      >
        <p className="text-lg font-semibold">{quantityText(unit)}</p>
        {unit.point !== null && (
          <Split
            estimate={unit.point}
            lower={unit.quantity}
            label={tr("Unit {code}", { code: unit.code })}
            keptAs={tr("in the unit")}
          />
        )}
        <p className="text-sm">
          <Link href={`/twin?plot=${unit.plotCode}`} className="text-primary hover:underline">
            {tr("Open the plot in the twin")}
          </Link>
        </p>
      </Section>
      <Section
        title={tr("Validation report")}
        note={
          latest === undefined
            ? undefined
            : tr("Written {date}. SHA-256 {hash}", {
                date: day(latest.createdAt),
                hash: latest.hash,
              })
        }
      >
        {checks.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr("No report.")}</p>
        ) : (
          <ul className="space-y-2">
            {checks.map((c) => (
              <li key={c.id} className="flex gap-2 text-sm">
                {c.passed ? (
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                    aria-label={tr("Passed")}
                  />
                ) : (
                  <X
                    className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                    aria-label={tr("Did not pass")}
                  />
                )}
                <span>
                  <span className="font-medium">{c.title}</span>
                  {!c.blocking && (
                    <span className="text-muted-foreground"> ({tr("recorded, not blocking")})</span>
                  )}
                  <br />
                  <span className="text-muted-foreground">{c.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {unit.authorization !== null && (
        <Section title={tr("Article 6 authorization")}>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            {Object.entries(unit.authorization).map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted-foreground">
                  {k.replace(/([A-Z])/g, " $1").toLowerCase()}
                </dt>
                <dd className="font-medium">{typeof v === "string" ? v : JSON.stringify(v)}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
      <Section
        title={tr("Ledger history")}
        note={tr("Each event is hash-chained to the one before it.")}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">{tr("Entry")}</TableHead>
              <TableHead>{tr("Event")}</TableHead>
              <TableHead>{tr("When")}</TableHead>
              <TableHead>{tr("Hash")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {unit.events.map((e) => (
              <TableRow key={e.seq}>
                <TableCell className="text-right">{e.seq}</TableCell>
                <TableCell>{e.type.replace("unit.", "")}</TableCell>
                <TableCell>{e.at.replace("T", " ").slice(0, 16)}</TableCell>
                <TableCell className="font-mono text-xs">{e.hash.slice(0, 16)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
    </div>
  );
}
