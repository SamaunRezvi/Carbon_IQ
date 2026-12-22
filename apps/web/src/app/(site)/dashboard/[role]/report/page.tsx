import { requireWorkspace } from "@/lib/server/identity";
import { notFound } from "next/navigation";
import {
  checkLedger,
  listRecalibrations,
  listUnits,
  platformStats,
  verifyAudit,
} from "@carbon-iq/db";
import { StemChart } from "@/components/evidence/StemChart";
import { DatabaseNotice } from "@/components/workspace/notices";
import { quantityText } from "@/components/workspace/tables";
import { PrintButton } from "@/components/workspace/print-button";
import { ReportDraft } from "@/components/workspace/report-draft";
import { percent, report } from "@/lib/estimates";
import { plotEvidence, type PlotEvidence } from "@/lib/plot-evidence";
import { plots } from "@/lib/plots";
import { read } from "@/lib/server/db";
import { isRole } from "@/lib/site-roles";

export const dynamic = "force-dynamic";

interface Props {
  readonly params: Promise<{ role: string }>;
}

/** Printable audit report (FR-27). Every figure is read from stored records when it is opened. */
export default async function AuditReport({ params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  await requireWorkspace(role);
  const outcome = await read(async (db) => ({
    stats: await platformStats(db),
    main: await checkLedger(db, "main"),
    sandbox: await checkLedger(db, "sandbox"),
    audit: await verifyAudit(db),
    units: await listUnits(db),
    recals: await listRecalibrations(db),
  }));
  if (!outcome.ok) return <DatabaseNotice reason={outcome.reason} />;
  const { stats, main, sandbox, audit, units, recals } = outcome.value;
  const generated = new Date().toISOString().replace("T", " ").slice(0, 16);
  const ok = (v: boolean) => (v ? "intact" : "broken");
  // Every plot that backs a unit, in the order of the units table, with its stem records.
  const backing = [...new Set(units.map((u) => u.plotCode))].map((code) => ({
    code,
    units: units.filter((u) => u.plotCode === code).map((u) => u.code),
    evidence: plotEvidence(code),
  }));
  const csvFor = (codes: readonly string[]): string =>
    `/api/export/evidence?${codes.map((c) => `plot=${encodeURIComponent(c)}`).join("&")}`;

  return (
    <article className="mx-auto max-w-4xl space-y-6 bg-background p-6 print:p-0">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div>
          <p className="text-sm text-muted-foreground">C6·BD audit report</p>
          <h1 className="text-2xl font-bold">State of the platform at {generated} UTC</h1>
        </div>
        <PrintButton />
      </header>

      <ReportDraft />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">1. Integrity</h2>
        <p>
          Main ledger: {main.entries} entries in {main.batches} batches, chain{" "}
          {ok(main.verification.valid)}, batch roots {main.batchesValid ? "match" : "do not match"}.
          Sandbox: {sandbox.entries} entries, chain {ok(sandbox.verification.valid)}. Audit log:{" "}
          {audit.entries} entries, chain {ok(audit.valid)}. All hashes were recomputed when this
          report was opened.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">2. Data and model</h2>
        <p>
          Source: {plots.source.title}. {plots.source.attribution} Licence {plots.source.licence},
          version {plots.source.version}, retrieved {plots.source.retrievedAt}.{" "}
          {report.overall.plots} plots at {report.overall.sites} sites have an estimate and a lower
          bound at the {percent(report.level)} level. With each site left out of the model in turn,
          the bound held for {percent(report.overall.coverage)} of plots; the typical share withheld
          is {percent(report.overall.medianHaircut)}. The modelled quantity is a stand structure
          index, not carbon.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-1">Site</th>
              <th className="py-1 text-right">Plots</th>
              <th className="py-1 text-right">Bound held</th>
              <th className="py-1 text-right">Withheld</th>
            </tr>
          </thead>
          <tbody>
            {report.sites.map((s) => (
              <tr key={s.site} className="border-b">
                <td className="py-1">{s.site}</td>
                <td className="py-1 text-right">{s.plots}</td>
                <td className="py-1 text-right">{percent(s.coverage)}</td>
                <td className="py-1 text-right">{percent(s.medianHaircut)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">3. Recalibrations from field checks</h2>
        {recals.length === 0 ? (
          <p>None recorded. {stats.fieldChecks} field checks are on record.</p>
        ) : (
          <ul className="list-disc pl-5">
            {recals.map((r) => (
              <li key={`${r.site}-${r.at}`}>
                {r.site}, {r.at.slice(0, 10)}, by {r.runBy} from {r.plotsUsed} plots: withheld{" "}
                {percent(r.before.haircut)} before, {percent(r.after.haircut)} after ({r.ledger}).
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">4. Units</h2>
        {units.length === 0 ? (
          <p>No unit has been proposed.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="py-1">Unit</th>
                <th className="py-1">Plot</th>
                <th className="py-1">State</th>
                <th className="py-1 text-right">Quantity</th>
                <th className="py-1">Ledger</th>
              </tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.code} className="border-b">
                  <td className="py-1 font-mono">{u.code}</td>
                  <td className="py-1 font-mono">{u.plotCode}</td>
                  <td className="py-1">{u.state}</td>
                  <td className="py-1 text-right">{quantityText(u)}</td>
                  <td className="py-1">{u.ledger}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">5. Stations and consent</h2>
        <p>
          {stats.devices} active stations, {stats.messagesLastDay} messages in the last 24 hours,{" "}
          {stats.openAlerts} open alerts of which {stats.openCritical} critical. Consent records:{" "}
          {stats.consent.length === 0
            ? "none"
            : stats.consent.map((c) => `${String(c.count)} ${c.status}`).join(", ")}
          .
        </p>
      </section>

      <section className="space-y-4 print:break-before-page">
        <h2 className="text-lg font-semibold">6. Plot evidence</h2>
        <p>
          The measured stems of every plot behind a unit above, each traced to its row in the
          published files of {plots.source.title} ({plots.source.version}). Species, diameter at
          breast height and height are as recorded in the field; nothing in this section is drawn or
          modelled. Stem records as CSV:{" "}
          {backing.length > 0 && (
            <>
              <a className="underline" href={csvFor(backing.map((b) => b.code))}>
                these plots
              </a>
              ,{" "}
            </>
          )}
          <a className="underline" href="/api/export/evidence">
            the whole data set
          </a>
          .
        </p>
        {backing.length === 0 ? (
          <p>No unit has been proposed, so no plot is listed here.</p>
        ) : (
          backing.map((b) => (
            <PlotBlock key={b.code} code={b.code} units={b.units} evidence={b.evidence} />
          ))
        )}
      </section>
    </article>
  );
}

function PlotBlock({
  code,
  units,
  evidence: e,
}: {
  readonly code: string;
  readonly units: readonly string[];
  readonly evidence: PlotEvidence | null;
}) {
  if (e === null) {
    return (
      <div className="space-y-1 border-t pt-3">
        <h3 className="font-semibold">Plot {code}</h3>
        <p className="text-sm">
          Units {units.join(", ")}. This plot is not in the published survey files, so it has no
          stem records here.
        </p>
      </div>
    );
  }
  const stems = [
    ...e.trees.map((t, i) => ({ ...t, tag: `T${String(i + 1)}` })),
    ...e.saplings.map((t, i) => ({ ...t, tag: `S${String(i + 1)}` })),
  ];
  const fileOf = (kind: "tree" | "sapling"): string | undefined =>
    (kind === "tree" ? e.trees : e.saplings)[0]?.record?.file;
  const treeFile = fileOf("tree");
  const saplingFile = fileOf("sapling");
  return (
    <div className="space-y-2 border-t pt-3">
      <h3 className="font-semibold">
        Plot <span className="font-mono">{e.id}</span>, {e.site}
      </h3>
      <p className="text-sm">
        Units {units.join(", ")}. Surveyed {e.surveyedAt ?? "on a date not recorded"}
        {e.ageYears === null
          ? ", stand age not recorded"
          : `, stand age ${String(e.ageYears)} years`}
        , tidal position {e.position ?? "not recorded"}. {e.trees.length} trees measured in the 10 m
        radius circle and {e.saplings.length} saplings in the 3 m circle.
        {treeFile !== undefined && (
          <>
            {" "}
            Tree rows are of <span className="break-all">{treeFile}</span>
            {saplingFile !== undefined && (
              <>
                , sapling rows of <span className="break-all">{saplingFile}</span>
              </>
            )}
            ; the header is row 1.
          </>
        )}
      </p>
      <StemChart plotId={e.id} stems={stems} />
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="py-1">Tag</th>
            <th className="py-1">Species</th>
            <th className="py-1 text-right">Diameter (cm)</th>
            <th className="py-1 text-right">Height (m)</th>
            <th className="py-1 text-right">Row</th>
            <th className="py-1 text-right">Field no.</th>
          </tr>
        </thead>
        <tbody>
          {stems.map((s) => (
            <tr key={s.tag} className="border-b break-inside-avoid">
              <td className="py-0.5 font-mono">{s.tag}</td>
              <td className="py-0.5 italic">{s.species}</td>
              <td className="py-0.5 text-right tabular-nums">{s.dbh}</td>
              <td className="py-0.5 text-right tabular-nums">{s.height}</td>
              <td className="py-0.5 text-right tabular-nums">{s.record?.row ?? "Not recorded"}</td>
              <td className="py-0.5 text-right tabular-nums">{s.record?.fieldNo ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">
        Evidence view of this plot in 3D (stems at measured size, positions drawn):{" "}
        <a className="underline" href={`/twin?plot=${encodeURIComponent(e.id)}&view=evidence`}>
          /twin?plot={e.id}&amp;view=evidence
        </a>
        . Records as CSV:{" "}
        <a className="underline" href={`/api/export/evidence?plot=${encodeURIComponent(e.id)}`}>
          /api/export/evidence?plot={e.id}
        </a>
        .
      </p>
    </div>
  );
}
