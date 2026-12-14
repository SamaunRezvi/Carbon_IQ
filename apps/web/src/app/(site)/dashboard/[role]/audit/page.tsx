import { requireWorkspace } from "@/lib/server/identity";
import { notFound } from "next/navigation";
import { checkLedger, recentAudit, verifyAudit } from "@carbon-iq/db";
import { ShieldCheck } from "lucide-react";
import { StatsCard } from "@/components/site/bits";
import { DatabaseNotice, Section } from "@/components/workspace/notices";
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

// Where readings come from stays in the database for administrators; it is not shown here.
function withoutOrigin(detail: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(detail).filter(([k]) => k !== "origin"));
}

interface Props {
  readonly params: Promise<{ role: string }>;
}

export default async function AuditPage({ params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  await requireWorkspace(role);
  const tr = tx(await requestLocale());
  const outcome = await read(async (db) => ({
    audit: await verifyAudit(db),
    main: await checkLedger(db, "main"),
    sandbox: await checkLedger(db, "sandbox"),
    rows: await recentAudit(db, 200),
  }));
  if (!outcome.ok) return <DatabaseNotice reason={outcome.reason} />;
  const { audit, main, sandbox, rows } = outcome.value;
  const status = (valid: boolean) => (valid ? tr("Intact") : tr("Broken"));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{tr("Audit log")}</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          label={tr("Audit log, {count} entries", { count: audit.entries })}
          value={status(audit.valid)}
          icon={ShieldCheck}
        />
        <StatsCard
          label={tr("Main ledger, {count} entries", { count: main.entries })}
          value={status(main.verification.valid && main.batchesValid)}
          icon={ShieldCheck}
        />
        <StatsCard
          label={tr("Sandbox, {count} entries", { count: sandbox.entries })}
          value={status(sandbox.verification.valid && sandbox.batchesValid)}
          icon={ShieldCheck}
        />
      </div>
      <Section
        title={tr("Every change, newest first")}
        note={tr(
          "The log is hash-chained and the database refuses edits and deletes. The checks above recompute every hash now.",
        )}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">{tr("Entry")}</TableHead>
              <TableHead>{tr("When")}</TableHead>
              <TableHead>{tr("Who")}</TableHead>
              <TableHead>{tr("Action")}</TableHead>
              <TableHead>{tr("On")}</TableHead>
              <TableHead>{tr("Detail")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.seq}>
                <TableCell className="text-right">{r.seq}</TableCell>
                <TableCell>{r.at.replace("T", " ").slice(0, 16)}</TableCell>
                <TableCell>
                  {r.actorName ?? tr("System")}
                  {r.actorRole !== null && (
                    <span className="text-muted-foreground"> ({r.actorRole})</span>
                  )}
                </TableCell>
                <TableCell>{tr(r.action)}</TableCell>
                <TableCell className="font-mono text-xs">
                  {r.targetType} {r.targetId.length > 20 ? r.targetId.slice(0, 8) : r.targetId}
                </TableCell>
                <TableCell className="max-w-md truncate font-mono text-xs">
                  {JSON.stringify(withoutOrigin(r.detail))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
    </div>
  );
}
