import Link from "next/link";
import { ROLES as CORE_ROLES, VARIABLES } from "@carbon-iq/core";
import {
  freePlots,
  listDevices,
  listFieldChecks,
  listRecalibrations,
  listUnits,
  listUsers,
  ownerProjects,
  platformStats,
  siteNames,
  suggestPlots,
  checkLedger,
  waitingRequests,
  type AccessRequest,
  type Actor,
  type Db,
} from "@carbon-iq/db";
import {
  BadgeCheck,
  ClipboardList,
  Cpu,
  Download,
  ScrollText,
  ShieldCheck,
  Stamp,
  Users,
} from "lucide-react";
import * as act from "@/app/(site)/dashboard/[role]/actions";
import { EmptyState, StatsCard } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { report } from "@/lib/estimates";
import { ActionForm } from "./action-form";
import { AreaField, FieldRow, SelectField, TextField } from "./fields";
import { Notice, Section } from "./notices";
import { LedgerBadge } from "./state-badge";
import { UnitTable, day, fmt, unitOptions } from "./tables";

const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;

function NeedsUnits({ what }: { readonly what: string }) {
  return <p className="text-sm text-muted-foreground">No unit is {what} right now.</p>;
}

// ---------- Landowner ----------

export async function LandownerWork({
  db,
  actor,
}: {
  readonly db: Db;
  readonly actor: Actor | null;
}) {
  if (actor === null) {
    return (
      <Section title="My projects">
        <EmptyState title="Sign-in needed">
          A project holder sees and manages their own projects after signing in.
        </EmptyState>
      </Section>
    );
  }
  const ledger = actor.isTest ? "sandbox" : "main";
  const [projects, units, plots] = await Promise.all([
    ownerProjects(db, actor.id),
    listUnits(db, { ownerId: actor.id }),
    freePlots(db, ledger),
  ]);
  const projectOptions = projects.map((p) => ({ value: p.code, label: `${p.code} ${p.name}` }));
  const reviewing = units.filter((u) => ["proposed", "validated", "verified"].includes(u.state));
  const proposed = units.filter((u) => u.state === "proposed");
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatsCard label="Projects" value={String(projects.length)} icon={ClipboardList} />
        <StatsCard label="Units under review" value={String(reviewing.length)} icon={BadgeCheck} />
        <StatsCard
          label="Units issued"
          value={String(
            units.filter((u) => ["issued", "authorized", "retired"].includes(u.state)).length,
          )}
          icon={Stamp}
        />
      </div>
      <Section
        title="My projects"
        note="Each plot shows the consent on record and its unit, if one is open."
      >
        {projects.length === 0 ? (
          <EmptyState title="No project registered">
            Register a project below with the surveyed plots it covers.
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Plots, consent and unit</TableHead>
                <TableHead>Ledger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.map((p) => (
                <TableRow key={p.code}>
                  <TableCell>
                    <span className="font-mono font-medium">{p.code}</span>
                    <br />
                    <span className="text-muted-foreground">{p.name}</span>
                  </TableCell>
                  <TableCell>{p.site}</TableCell>
                  <TableCell className="whitespace-normal">
                    {p.plots.map((pl) => (
                      <span key={pl.code} className="mr-3 inline-block">
                        <span className="font-mono">{pl.code}</span>{" "}
                        <span className="text-muted-foreground">consent {pl.consent}</span>
                        {pl.unit !== null && <span className="font-mono"> {pl.unit}</span>}
                      </span>
                    ))}
                  </TableCell>
                  <TableCell>
                    <LedgerBadge ledger={p.ledger} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
      <div className="grid gap-6 xl:grid-cols-2">
        <Section
          title="Register a project"
          note="All plots of one project must be at one site. A plot can belong to one project only."
        >
          <ActionForm
            action={act.registerProjectAction.bind(null, "landowner")}
            submit="Register project"
          >
            <TextField name="name" label="Project name" />
            <div className="space-y-1.5">
              <label htmlFor="f-plots" className="text-sm font-medium">
                Plots
              </label>
              <select
                id="f-plots"
                name="plots"
                multiple
                required
                size={8}
                className="w-full rounded-lg border border-input bg-transparent px-2 py-1 text-sm"
              >
                {plots.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code} {p.site} {p.position ?? ""}{" "}
                    {p.age === null ? "" : `${String(p.age)} y`}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">Hold Ctrl or Cmd to choose several.</p>
            </div>
          </ActionForm>
        </Section>
        <Section
          title="Record consent and benefit share"
          note="One record per party with a claim to the land. The signed paper stays with you; the text you paste is hashed so the record proves which version was signed."
        >
          {projects.length === 0 ? (
            <NeedsUnits what="waiting: register a project first, then" />
          ) : (
            <ActionForm
              action={act.recordConsentAction.bind(null, "landowner")}
              submit="Record consent"
            >
              <FieldRow>
                <SelectField name="project" label="Project" options={projectOptions} />
                <TextField name="plot" label="Plot code" />
              </FieldRow>
              <FieldRow>
                <TextField name="partyName" label="Party" />
                <SelectField
                  name="partyRole"
                  label="Their claim"
                  options={[
                    { value: "owner", label: "Owner" },
                    { value: "co_owner", label: "Co-owner" },
                    { value: "tenant", label: "Tenant" },
                    { value: "community", label: "Community" },
                  ]}
                />
              </FieldRow>
              <FieldRow>
                <SelectField
                  name="status"
                  label="Consent"
                  options={[
                    { value: "granted", label: "Granted" },
                    { value: "pending", label: "Pending" },
                    { value: "withdrawn", label: "Withdrawn" },
                  ]}
                />
                <TextField name="evidenceRef" label="Where the signed record is kept" />
              </FieldRow>
              <AreaField name="documentText" label="Text of the signed agreement" />
              <AreaField
                name="recipients"
                label="Benefit share"
                hint="One recipient per line, for example: Village committee: 40%"
              />
            </ActionForm>
          )}
        </Section>
      </div>
      <Section
        title="Propose a unit"
        note="The quantity is always the lower bound for the plot. A validation report is written at once and its hash goes on the ledger."
      >
        {projects.length === 0 ? (
          <NeedsUnits what="possible yet: register a project first, so none" />
        ) : (
          <ActionForm action={act.proposeUnitAction.bind(null, "landowner")} submit="Propose unit">
            <FieldRow>
              <SelectField name="project" label="Project" options={projectOptions} />
              <TextField name="plot" label="Plot code" />
            </FieldRow>
          </ActionForm>
        )}
        {proposed.length > 0 && (
          <ActionForm
            action={act.revalidateUnitAction.bind(null, "landowner")}
            submit="Run validation again"
            variant="outline"
          >
            <SelectField
              name="unit"
              label="Unit whose report did not pass"
              options={unitOptions(proposed)}
            />
          </ActionForm>
        )}
      </Section>
      <Section title="My units">
        <UnitTable
          units={units}
          role="landowner"
          empty="Propose a unit for a plot of your project."
        />
      </Section>
    </>
  );
}

// ---------- Auditor ----------

export async function AuditorWork({
  db,
  actor,
}: {
  readonly db: Db;
  readonly actor: Actor | null;
}) {
  const [validated, checks, recals, sites, stats] = await Promise.all([
    listUnits(db, { state: "validated" }),
    listFieldChecks(db),
    listRecalibrations(db),
    siteNames(db),
    platformStats(db),
  ]);
  const weak = report.sites.filter((s) => s.coverage < 0.9).map((s) => s.site);
  const today = Number(new Date().toISOString().slice(0, 10).replaceAll("-", ""));
  const suggestions = await Promise.all(
    weak.map(async (s) => ({ site: s, plots: await suggestPlots(db, s, 4, today) })),
  );
  const checkOptions = checks
    .filter((c) => c.unitCode === null)
    .map((c) => ({ value: c.id, label: `#${c.id} ${c.plotCode} measured ${day(c.measuredOn)}` }));
  const canAct = actor !== null;
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          label="Waiting for verification"
          value={String(validated.length)}
          icon={BadgeCheck}
        />
        <StatsCard
          label="Field checks recorded"
          value={String(stats.fieldChecks)}
          icon={ClipboardList}
        />
        <StatsCard label="Open station alerts" value={String(stats.openAlerts)} icon={Cpu} />
        <StatsCard
          label="Last recalibration"
          value={stats.lastRecalibration === null ? "None" : day(stats.lastRecalibration)}
          icon={ShieldCheck}
        />
      </div>
      <Section
        title="Units waiting for verification"
        note="Verify a unit against your own field check of its plot. The person who verifies cannot issue."
      >
        <UnitTable
          units={validated}
          role="auditor"
          empty="Nothing is waiting. Validated units appear here."
        />
        {canAct && validated.length > 0 && (
          <div className="grid gap-6 lg:grid-cols-2">
            <ActionForm action={act.verifyUnitAction.bind(null, "auditor")} submit="Verify unit">
              <SelectField name="unit" label="Unit" options={unitOptions(validated)} />
              {checkOptions.length === 0 ? (
                <Notice>Record a field check of the unit&apos;s plot first.</Notice>
              ) : (
                <SelectField name="check" label="Your field check" options={checkOptions} />
              )}
            </ActionForm>
            <ActionForm
              action={act.rejectUnitAction.bind(null, "auditor")}
              submit="Reject unit"
              variant="destructive"
            >
              <SelectField name="unit" label="Unit" options={unitOptions(validated)} />
              <TextField name="reason" label="Reason" />
            </ActionForm>
          </div>
        )}
      </Section>
      <div className="grid gap-6 xl:grid-cols-2">
        <Section
          title="Record a field check"
          note="Your own measurement of a plot, as the stand structure index (sum of diameter squared times height over trees, cm2 m)."
        >
          {canAct ? (
            <ActionForm
              action={act.fieldCheckAction.bind(null, "auditor")}
              submit="Record field check"
            >
              <FieldRow>
                <TextField name="plot" label="Plot code" />
                <TextField name="value" label="Measured index (cm2 m)" type="number" step="any" />
              </FieldRow>
              <FieldRow>
                <TextField
                  name="method"
                  label="Method"
                  hint="For example: diameter tape at 1.37 m, laser height"
                />
                <TextField name="measuredOn" label="Measured on" type="date" />
              </FieldRow>
              <TextField name="notes" label="Notes" required={false} />
            </ActionForm>
          ) : (
            <Notice>Field checks are recorded by a signed-in auditor.</Notice>
          )}
        </Section>
        <Section
          title="Where to measure next"
          note="Stratified random choice by tidal position and age class at the sites where the bound held for fewer than nine plots in ten (FR-10). The draw changes daily and repeats within a day."
        >
          {suggestions.map((s) => (
            <p key={s.site} className="text-sm">
              <span className="font-medium">{s.site}:</span>{" "}
              <span className="font-mono">{s.plots.join(", ")}</span>
            </p>
          ))}
        </Section>
      </div>
      <Section
        title="Recalibrate a site"
        note="Uses the latest field check of each plot at the site. With fewer than 19 measured plots the bound can widen but never narrow (FR-09)."
      >
        {canAct && (
          <ActionForm action={act.recalibrateAction.bind(null, "auditor")} submit="Recalibrate">
            <SelectField
              name="site"
              label="Site"
              options={sites.map((s) => ({ value: s, label: s }))}
            />
          </ActionForm>
        )}
        {recals.length === 0 ? (
          <EmptyState title="No recalibration yet">
            Each run appears here with its before and after values.
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Site</TableHead>
                <TableHead className="text-right">Plots</TableHead>
                <TableHead className="text-right">Withheld before</TableHead>
                <TableHead className="text-right">Withheld after</TableHead>
                <TableHead className="text-right">Held before</TableHead>
                <TableHead className="text-right">Held after</TableHead>
                <TableHead>Ledger</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recals.map((r) => (
                <TableRow key={`${r.site}-${r.at}`}>
                  <TableCell>{r.site}</TableCell>
                  <TableCell className="text-right">{r.plotsUsed}</TableCell>
                  <TableCell className="text-right">{pct(r.before.haircut)}</TableCell>
                  <TableCell className="text-right">{pct(r.after.haircut)}</TableCell>
                  <TableCell className="text-right">
                    {r.before.coverage === null ? "n/a" : pct(r.before.coverage)}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.after.coverage === null ? "n/a" : pct(r.after.coverage)}
                  </TableCell>
                  <TableCell>
                    <LedgerBadge ledger={r.ledger} />
                  </TableCell>
                  <TableCell>{day(r.at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
      <Section title="Field checks">
        {checks.length === 0 ? (
          <EmptyState title="No field checks">Recorded checks appear here.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Check</TableHead>
                <TableHead>Plot</TableHead>
                <TableHead className="text-right">Index</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>By</TableHead>
                <TableHead>Used for</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {checks.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono">#{c.id}</TableCell>
                  <TableCell>
                    <span className="font-mono">{c.plotCode}</span>{" "}
                    <span className="text-muted-foreground">{c.site}</span>
                  </TableCell>
                  <TableCell className="text-right">{fmt(c.value)}</TableCell>
                  <TableCell className="whitespace-normal">{c.method}</TableCell>
                  <TableCell>{c.auditor}</TableCell>
                  <TableCell className="font-mono">{c.unitCode ?? ""}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
    </>
  );
}

// ---------- Registry ----------

export async function RegistryWork({
  db,
  actor,
}: {
  readonly db: Db;
  readonly actor: Actor | null;
}) {
  const [verified, issued, all, main, sandbox] = await Promise.all([
    listUnits(db, { state: "verified" }),
    listUnits(db, { state: "issued" }),
    listUnits(db),
    checkLedger(db, "main"),
    checkLedger(db, "sandbox"),
  ]);
  const canAct = actor !== null;
  const count = (state: string) => all.filter((u) => u.state === state).length;
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          label="Units issued"
          value={String(count("issued") + count("authorized"))}
          icon={Stamp}
        />
        <StatsCard
          label="Verified, waiting to issue"
          value={String(verified.length)}
          icon={BadgeCheck}
        />
        <StatsCard label="Retired" value={String(count("retired"))} icon={ScrollText} />
        <StatsCard
          label="Main ledger"
          value={main.verification.valid && main.batchesValid ? "Intact" : "Broken"}
          icon={ShieldCheck}
        />
      </div>
      <Section
        title="Verified units"
        note="Issue needs granted consent from every party, a unit in tCO2e, and a different person from the verifier."
      >
        <UnitTable
          units={verified}
          role="registry"
          empty="Units appear here after an auditor verifies them."
        />
        {canAct && verified.length > 0 && (
          <div className="grid gap-6 lg:grid-cols-2">
            <ActionForm action={act.issueAction.bind(null, "registry")} submit="Issue unit">
              <SelectField name="unit" label="Unit" options={unitOptions(verified)} />
            </ActionForm>
            <ActionForm
              action={act.rejectUnitAction.bind(null, "registry")}
              submit="Reject unit"
              variant="destructive"
            >
              <SelectField name="unit" label="Unit" options={unitOptions(verified)} />
              <TextField name="reason" label="Reason" />
            </ActionForm>
          </div>
        )}
        {verified.some((u) => u.unit === "index") && (
          <Notice>
            Units measured as a stand index cannot be issued. Issue opens once a cited carbon method
            is loaded (FR-11).
          </Notice>
        )}
      </Section>
      {canAct && issued.length > 0 && (
        <Section
          title="Retire a unit"
          note="Retirement is final. Name who the reduction is claimed for."
        >
          <ActionForm action={act.retireAction.bind(null, "registry")} submit="Retire unit">
            <FieldRow>
              <SelectField name="unit" label="Unit" options={unitOptions(issued)} />
              <TextField name="beneficiary" label="Retired on behalf of" />
            </FieldRow>
          </ActionForm>
        </Section>
      )}
      <Section
        title="Ledger checks"
        note="Every hash and batch root recomputed from the stored entries just now."
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ledger</TableHead>
              <TableHead className="text-right">Entries</TableHead>
              <TableHead className="text-right">Batches</TableHead>
              <TableHead>Chain</TableHead>
              <TableHead>Batch roots</TableHead>
              <TableHead>File</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[main, sandbox].map((c) => (
              <TableRow key={c.ledger}>
                <TableCell>
                  <LedgerBadge ledger={c.ledger} />
                </TableCell>
                <TableCell className="text-right">{c.entries}</TableCell>
                <TableCell className="text-right">{c.batches}</TableCell>
                <TableCell>
                  {c.verification.valid
                    ? "Intact"
                    : `Breaks at entry ${String(c.verification.index)} (${c.verification.reason})`}
                </TableCell>
                <TableCell>{c.batchesValid ? "Match" : "Mismatch"}</TableCell>
                <TableCell>
                  <Button variant="outline" size="sm" asChild>
                    <a href={`/api/export/registry?ledger=${c.ledger}`}>
                      <Download /> Registry file
                    </a>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {canAct && (
          <ActionForm
            action={act.sealAction.bind(null, "registry")}
            submit="Seal open entries into a batch"
            variant="outline"
          >
            <SelectField
              name="ledger"
              label="Ledger"
              options={
                actor.isTest
                  ? [{ value: "sandbox", label: "Sandbox" }]
                  : [{ value: "main", label: "Main ledger" }]
              }
            />
          </ActionForm>
        )}
      </Section>
      <Section
        title="Issuing rules"
        note="One open unit per plot. No unit without recorded consent. The credited amount is the lower bound, never the estimate. The person who verifies a unit cannot issue it."
      >
        <></>
      </Section>
    </>
  );
}

// ---------- Regulator ----------

export async function RegulatorWork({
  db,
  actor,
}: {
  readonly db: Db;
  readonly actor: Actor | null;
}) {
  const [issued, all] = await Promise.all([listUnits(db, { state: "issued" }), listUnits(db)]);
  return (
    <>
      <Section
        title="Article 6 authorization"
        note="Authorize an issued unit for international transfer and record the corresponding adjustment Bangladesh will apply. Units used at home need no authorization."
      >
        <Notice>
          <p>
            Under the ministry&apos;s notification of 27 June 2024, the A6 DNA Governing Board
            decides authorization and corresponding adjustments, its Technical Committee reviews
            each request, and the DNA Secretariat at the Department of Environment issues the letter
            of authorization. This page records the Board&apos;s decision; it does not make it.
          </p>
          <p className="mt-2">
            A mangrove unit cannot be authorized yet. Bangladesh&apos;s Standardized Crediting
            Framework covers solar home systems only, its approved verifiers cover the energy sector
            only, it admits activities started after 1 January 2021, and no mangrove methodology has
            been adopted. Source:{" "}
            <a
              href="https://doe.gov.bd/pages/biographies/6922dd50933eb65569e1473e"
              className="underline underline-offset-2"
              target="_blank"
              rel="noreferrer"
            >
              Department of Environment, Article 6 documents
            </a>
            , read 14 December 2026.
          </p>
        </Notice>
        <UnitTable units={issued} role="regulator" empty="Issued units appear here." />
        {actor !== null && issued.length > 0 && (
          <ActionForm
            action={act.authorizeAction.bind(null, "regulator")}
            submit="Record authorization"
          >
            <FieldRow>
              <SelectField name="unit" label="Unit" options={unitOptions(issued)} />
              <TextField name="letterRef" label="Letter of authorization reference" />
            </FieldRow>
            <FieldRow>
              <TextField name="acquiringParty" label="Acquiring party" />
              <SelectField
                name="useType"
                label="Authorized use"
                options={[
                  { value: "ndc", label: "Towards another country's NDC" },
                  { value: "oimp", label: "Other international mitigation purposes" },
                ]}
              />
            </FieldRow>
            <FieldRow>
              <SelectField
                name="firstTransfer"
                label="First transfer is defined as"
                options={[
                  { value: "authorization", label: "Authorization" },
                  { value: "issuance", label: "Issuance" },
                  { value: "use_or_cancellation", label: "Use or cancellation" },
                ]}
              />
              <TextField
                name="adjustment"
                label="Corresponding adjustment"
                hint="Year and accounting method"
              />
            </FieldRow>
          </ActionForm>
        )}
      </Section>
      <Section title="All units">
        <UnitTable units={all} role="regulator" empty="No unit has been proposed yet." />
      </Section>
    </>
  );
}

// ---------- Buyer ----------

export async function BuyerWork({ db, actor }: { readonly db: Db; readonly actor: Actor | null }) {
  const available = [
    ...(await listUnits(db, { state: "issued" })),
    ...(await listUnits(db, { state: "authorized" })),
  ];
  return (
    <Section
      title="Available units"
      note="Each unit links to its plot, validation report and ledger history."
    >
      <UnitTable
        units={available}
        role="buyer"
        empty="No unit has been issued, so there is nothing to retire. Units appear here once issued."
      />
      {actor !== null && available.length > 0 && (
        <ActionForm action={act.retireAction.bind(null, "buyer")} submit="Retire unit">
          <FieldRow>
            <SelectField name="unit" label="Unit" options={unitOptions(available)} />
            <TextField name="beneficiary" label="Retired on behalf of" />
          </FieldRow>
        </ActionForm>
      )}
    </Section>
  );
}

// ---------- Administrator ----------

export async function AdminWork({ db, actor }: { readonly db: Db; readonly actor: Actor | null }) {
  const [users, devices, sites, stats, waiting] = await Promise.all([
    listUsers(db),
    listDevices(db),
    siteNames(db),
    platformStats(db),
    actor === null || actor.isTest
      ? Promise.resolve<AccessRequest[]>([])
      : waitingRequests(db, actor),
  ]);
  const canAct = actor !== null;
  const shown = users.filter((u) => u.isTest === (actor?.isTest ?? false));
  const roleBoxes = (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">Roles</legend>
      <div className="flex flex-wrap gap-3">
        {CORE_ROLES.map((r) => (
          <label key={r} className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" name="roles" value={r} /> {r}
          </label>
        ))}
      </div>
    </fieldset>
  );
  const siteOptions = sites.map((s) => ({ value: s, label: s }));
  const variables = Object.entries(VARIABLES)
    .map(([k, v]) => `${k} (${v.unit})`)
    .join(", ");
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard label="Accounts" value={String(shown.length)} icon={Users} />
        <StatsCard label="Stations" value={String(stats.devices)} icon={Cpu} />
        <StatsCard
          label="Messages in 24 hours"
          value={fmt(stats.messagesLastDay)}
          icon={ScrollText}
        />
        <StatsCard label="Audit entries" value={fmt(stats.auditEntries)} icon={ShieldCheck} />
      </div>
      {actor !== null && !actor.isTest && (
        <Section
          title="Waiting to be checked"
          note="People who signed in on their own and asked to be a landowner or a buyer. Check who they are (land papers or an NGO or Forest Department referral for landowners, a trade licence for buyers) before approving. A refusal needs a reason; the person sees it."
        >
          {waiting.length === 0 ? (
            <EmptyState title="Nobody is waiting">
              New requests appear here when someone asks for a role.
            </EmptyState>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Asked to be</TableHead>
                    <TableHead>What they wrote</TableHead>
                    <TableHead>Asked on</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {waiting.map((r) => (
                    <TableRow key={r.userId}>
                      <TableCell>{r.name}</TableCell>
                      <TableCell>{r.email}</TableCell>
                      <TableCell>{r.role}</TableCell>
                      <TableCell className="max-w-sm whitespace-normal">{r.note}</TableCell>
                      <TableCell>{day(r.requestedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ActionForm
                action={act.decideAccessAction.bind(null, "admin")}
                submit="Save decision"
              >
                <FieldRow>
                  <SelectField
                    name="request"
                    label="Person"
                    options={waiting.map((r) => ({
                      value: r.userId,
                      label: `${r.name}, ${r.role}`,
                    }))}
                  />
                  <SelectField
                    name="decision"
                    label="Decision"
                    options={[
                      { value: "approved", label: "Approve" },
                      { value: "rejected", label: "Refuse" },
                    ]}
                  />
                </FieldRow>
                <TextField
                  name="reason"
                  label="Reason for refusing"
                  required={false}
                  hint="Needed only to refuse. Write it plainly; the person reads it."
                />
              </ActionForm>
            </>
          )}
        </Section>
      )}
      <Section
        title="Accounts"
        note="The administrator manages accounts and stations and has no say over units. Make accounts for auditors, registry officers and regulators here; they then sign in with Google using the same email."
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Roles</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Id</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((u) => (
              <TableRow key={u.id}>
                <TableCell>{u.name}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{u.roles.join(", ")}</TableCell>
                <TableCell>{u.disabled ? "Disabled" : "Active"}</TableCell>
                <TableCell className="font-mono text-xs">{u.id.slice(0, 8)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {canAct && (
          <div className="grid gap-6 xl:grid-cols-3">
            <ActionForm action={act.createUserAction.bind(null, "admin")} submit="Create account">
              <TextField name="name" label="Full name" />
              <TextField name="email" label="Email" type="email" />
              {roleBoxes}
            </ActionForm>
            <ActionForm
              action={act.setRolesAction.bind(null, "admin")}
              submit="Save roles"
              variant="outline"
            >
              <SelectField
                name="user"
                label="Account"
                options={shown.map((u) => ({ value: u.id, label: u.name }))}
              />
              {roleBoxes}
            </ActionForm>
            <ActionForm
              action={act.setDisabledAction.bind(null, "admin")}
              submit="Apply"
              variant="outline"
            >
              <SelectField
                name="user"
                label="Account"
                options={shown.map((u) => ({ value: u.id, label: u.name }))}
              />
              <SelectField
                name="disable"
                label="Change"
                options={[
                  { value: "true", label: "Disable" },
                  { value: "false", label: "Enable" },
                ]}
              />
            </ActionForm>
          </div>
        )}
      </Section>
      <Section title="Stations" note={`Variables a station can report: ${variables}.`}>
        {devices.length === 0 ? (
          <EmptyState title="No station registered">
            Register a station with its public key below.
          </EmptyState>
        ) : (
          <p className="text-sm">
            {devices.length} stations. See{" "}
            <Link href="/dashboard/admin/readings" className="text-primary hover:underline">
              stations and readings
            </Link>
            .
          </p>
        )}
        {canAct && (
          <div className="grid gap-6 xl:grid-cols-2">
            <ActionForm
              action={act.registerDeviceAction.bind(null, "admin")}
              submit="Register station"
            >
              <FieldRow>
                <TextField name="id" label="Station id" />
                <TextField name="label" label="Label" />
              </FieldRow>
              <FieldRow>
                <SelectField name="site" label="Site" options={siteOptions} />
                <TextField name="plot" label="Plot code" required={false} />
              </FieldRow>
              <TextField
                name="variables"
                label="Variables"
                hint="Comma separated, for example: water_level, salinity"
              />
              <AreaField
                name="publicKey"
                label="Public key"
                hint="Ed25519, SPKI DER in base64. The private key never leaves the station."
              />
            </ActionForm>
            <ActionForm action={act.addStationAction.bind(null, "admin")} submit="Add feed station">
              <FieldRow>
                <TextField name="id" label="Station id" />
                <TextField name="label" label="Label" />
              </FieldRow>
              <FieldRow>
                <SelectField name="site" label="Site" options={siteOptions} />
                <TextField name="plot" label="Plot code" />
              </FieldRow>
              <TextField
                name="variables"
                label="Variables"
                defaultValue="water_level, salinity, water_temperature"
              />
            </ActionForm>
          </div>
        )}
        {canAct && devices.length > 0 && (
          <div className="grid gap-6 xl:grid-cols-2">
            <ActionForm
              action={act.calibrationAction.bind(null, "admin")}
              submit="Record calibration"
            >
              <FieldRow>
                <SelectField
                  name="device"
                  label="Station"
                  options={devices.map((d) => ({ value: d.id, label: d.id }))}
                />
                <TextField name="variable" label="Variable" />
              </FieldRow>
              <FieldRow>
                <TextField name="offset" label="Offset" type="number" step="any" defaultValue="0" />
                <TextField name="scale" label="Scale" type="number" step="any" defaultValue="1" />
              </FieldRow>
              <FieldRow>
                <TextField name="reference" label="Reference instrument" />
                <TextField name="certificate" label="Certificate" />
              </FieldRow>
              <FieldRow>
                <TextField name="performedAt" label="Done on" type="datetime-local" />
                <TextField name="validUntil" label="Valid until" type="datetime-local" />
              </FieldRow>
            </ActionForm>
            <ActionForm
              action={act.retireDeviceAction.bind(null, "admin")}
              submit="Retire station"
              variant="destructive"
            >
              <SelectField
                name="device"
                label="Station"
                options={devices
                  .filter((d) => !d.retired)
                  .map((d) => ({ value: d.id, label: d.id }))}
              />
            </ActionForm>
          </div>
        )}
      </Section>
      {canAct && (
        <Section
          title="Clear feed and sandbox records"
          note="Removes feed stations with their readings and alerts, and the whole sandbox ledger. The main ledger and the audit log are kept, and this run is written to the audit log."
        >
          <ActionForm
            action={act.purgeAction.bind(null, "admin")}
            submit="Clear records"
            variant="destructive"
          >
            <TextField name="confirm" label="Type DELETE to confirm" />
          </ActionForm>
        </Section>
      )}
    </>
  );
}
