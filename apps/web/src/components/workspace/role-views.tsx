import Link from "next/link";
import { ROLES as CORE_ROLES, VARIABLES } from "@carbon-iq/core";
import {
  listDevices,
  listFieldChecks,
  listRecalibrations,
  listUnits,
  listUsers,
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
import { ROLE_NAME } from "@/lib/messages/account";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";
import { ActionForm } from "./action-form";
import { AreaField, FieldRow, SelectField, TextField } from "./fields";
import { Notice, Section } from "./notices";
import { LedgerBadge } from "./state-badge";
import { UnitTable, day, fmt, unitOptions } from "./tables";

const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;

// ---------- Auditor ----------

export async function AuditorWork({
  db,
  actor,
}: {
  readonly db: Db;
  readonly actor: Actor | null;
}) {
  const locale = await requestLocale();
  const tr = tx(locale);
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
    .map((c) => ({
      value: c.id,
      label: tr("#{id} {plot} measured {date}", {
        id: c.id,
        plot: c.plotCode,
        date: day(c.measuredOn),
      }),
    }));
  const canAct = actor !== null;
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          label={tr("Waiting for verification")}
          value={String(validated.length)}
          icon={BadgeCheck}
        />
        <StatsCard
          label={tr("Field checks recorded")}
          value={String(stats.fieldChecks)}
          icon={ClipboardList}
        />
        <StatsCard label={tr("Open station alerts")} value={String(stats.openAlerts)} icon={Cpu} />
        <StatsCard
          label={tr("Last recalibration")}
          value={stats.lastRecalibration === null ? tr("None") : day(stats.lastRecalibration)}
          icon={ShieldCheck}
        />
      </div>
      <Section
        title={tr("Units waiting for verification")}
        note={tr(
          "Verify a unit against your own field check of its plot. The person who verifies cannot issue.",
        )}
      >
        <UnitTable
          locale={locale}
          units={validated}
          role="auditor"
          empty={tr("Nothing is waiting. Validated units appear here.")}
        />
        {canAct && validated.length > 0 && (
          <div className="grid gap-6 lg:grid-cols-2">
            <ActionForm
              working={tr("Saving")}
              action={act.verifyUnitAction.bind(null, "auditor")}
              submit={tr("Verify unit")}
            >
              <SelectField name="unit" label={tr("Unit")} options={unitOptions(validated)} />
              {checkOptions.length === 0 ? (
                <Notice>{tr("Record a field check of the unit's plot first.")}</Notice>
              ) : (
                <SelectField name="check" label={tr("Your field check")} options={checkOptions} />
              )}
            </ActionForm>
            <ActionForm
              working={tr("Saving")}
              action={act.rejectUnitAction.bind(null, "auditor")}
              submit={tr("Reject unit")}
              variant="destructive"
            >
              <SelectField name="unit" label={tr("Unit")} options={unitOptions(validated)} />
              <TextField name="reason" label={tr("Reason")} />
            </ActionForm>
          </div>
        )}
      </Section>
      <div className="grid gap-6 xl:grid-cols-2">
        <Section
          title={tr("Record a field check")}
          note={tr(
            "Your own measurement of a plot, as the stand structure index (sum of diameter squared times height over trees, cm2 m).",
          )}
        >
          {canAct ? (
            <ActionForm
              working={tr("Saving")}
              action={act.fieldCheckAction.bind(null, "auditor")}
              submit={tr("Record field check")}
            >
              <FieldRow>
                <TextField name="plot" label={tr("Plot code")} />
                <TextField
                  name="value"
                  label={tr("Measured index (cm2 m)")}
                  type="number"
                  step="any"
                />
              </FieldRow>
              <FieldRow>
                <TextField
                  name="method"
                  label={tr("Method")}
                  hint={tr("For example: diameter tape at 1.37 m, laser height")}
                />
                <TextField name="measuredOn" label={tr("Measured on")} type="date" />
              </FieldRow>
              <TextField name="notes" label={tr("Notes")} required={false} />
            </ActionForm>
          ) : (
            <Notice>{tr("Field checks are recorded by a signed-in auditor.")}</Notice>
          )}
        </Section>
        <Section
          title={tr("Where to measure next")}
          note={tr(
            "Stratified random choice by tidal position and age class at the sites where the bound held for fewer than nine plots in ten (FR-10). The draw changes daily and repeats within a day.",
          )}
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
        title={tr("Recalibrate a site")}
        note={tr(
          "Uses the latest field check of each plot at the site. With fewer than 19 measured plots the bound can widen but never narrow (FR-09).",
        )}
      >
        {canAct && (
          <ActionForm
            working={tr("Saving")}
            action={act.recalibrateAction.bind(null, "auditor")}
            submit={tr("Recalibrate")}
          >
            <SelectField
              name="site"
              label={tr("Site")}
              options={sites.map((s) => ({ value: s, label: s }))}
            />
          </ActionForm>
        )}
        {recals.length === 0 ? (
          <EmptyState title={tr("No recalibration yet")}>
            {tr("Each run appears here with its before and after values.")}
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Site")}</TableHead>
                <TableHead className="text-right">{tr("Plots")}</TableHead>
                <TableHead className="text-right">{tr("Withheld before")}</TableHead>
                <TableHead className="text-right">{tr("Withheld after")}</TableHead>
                <TableHead className="text-right">{tr("Held before")}</TableHead>
                <TableHead className="text-right">{tr("Held after")}</TableHead>
                <TableHead>{tr("Ledger")}</TableHead>
                <TableHead>{tr("When")}</TableHead>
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
                    {r.before.coverage === null ? tr("n/a") : pct(r.before.coverage)}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.after.coverage === null ? tr("n/a") : pct(r.after.coverage)}
                  </TableCell>
                  <TableCell>
                    <LedgerBadge ledger={r.ledger} locale={locale} />
                  </TableCell>
                  <TableCell>{day(r.at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
      <Section title={tr("Field checks")}>
        {checks.length === 0 ? (
          <EmptyState title={tr("No field checks")}>
            {tr("Recorded checks appear here.")}
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Check")}</TableHead>
                <TableHead>{tr("Plot")}</TableHead>
                <TableHead className="text-right">{tr("Index")}</TableHead>
                <TableHead>{tr("Method")}</TableHead>
                <TableHead>{tr("By")}</TableHead>
                <TableHead>{tr("Used for")}</TableHead>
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
  const locale = await requestLocale();
  const tr = tx(locale);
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
          label={tr("Units issued")}
          value={String(count("issued") + count("authorized"))}
          icon={Stamp}
        />
        <StatsCard
          label={tr("Verified, waiting to issue")}
          value={String(verified.length)}
          icon={BadgeCheck}
        />
        <StatsCard label={tr("Retired")} value={String(count("retired"))} icon={ScrollText} />
        <StatsCard
          label={tr("Main ledger")}
          value={main.verification.valid && main.batchesValid ? tr("Intact") : tr("Broken")}
          icon={ShieldCheck}
        />
      </div>
      <Section
        title={tr("Verified units")}
        note={tr(
          "Issue needs granted consent from every party, a unit in tCO2e, and a different person from the verifier.",
        )}
      >
        <UnitTable
          locale={locale}
          units={verified}
          role="registry"
          empty={tr("Units appear here after an auditor verifies them.")}
        />
        {canAct && verified.length > 0 && (
          <div className="grid gap-6 lg:grid-cols-2">
            <ActionForm
              working={tr("Saving")}
              action={act.issueAction.bind(null, "registry")}
              submit={tr("Issue unit")}
            >
              <SelectField name="unit" label={tr("Unit")} options={unitOptions(verified)} />
            </ActionForm>
            <ActionForm
              working={tr("Saving")}
              action={act.rejectUnitAction.bind(null, "registry")}
              submit={tr("Reject unit")}
              variant="destructive"
            >
              <SelectField name="unit" label={tr("Unit")} options={unitOptions(verified)} />
              <TextField name="reason" label={tr("Reason")} />
            </ActionForm>
          </div>
        )}
        {verified.some((u) => u.unit === "index") && (
          <Notice>
            {tr(
              "Units measured as a stand index cannot be issued. Issue opens once a cited carbon method is loaded (FR-11).",
            )}
          </Notice>
        )}
      </Section>
      {canAct && issued.length > 0 && (
        <Section
          title={tr("Retire a unit")}
          note={tr("Retirement is final. Name who the reduction is claimed for.")}
        >
          <ActionForm
            working={tr("Saving")}
            action={act.retireAction.bind(null, "registry")}
            submit={tr("Retire unit")}
          >
            <FieldRow>
              <SelectField name="unit" label={tr("Unit")} options={unitOptions(issued)} />
              <TextField name="beneficiary" label={tr("Retired on behalf of")} />
            </FieldRow>
          </ActionForm>
        </Section>
      )}
      <Section
        title={tr("Ledger checks")}
        note={tr("Every hash and batch root recomputed from the stored entries just now.")}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Ledger")}</TableHead>
              <TableHead className="text-right">{tr("Entries")}</TableHead>
              <TableHead className="text-right">{tr("Batches")}</TableHead>
              <TableHead>{tr("Chain")}</TableHead>
              <TableHead>{tr("Batch roots")}</TableHead>
              <TableHead>{tr("File")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[main, sandbox].map((c) => (
              <TableRow key={c.ledger}>
                <TableCell>
                  <LedgerBadge ledger={c.ledger} locale={locale} />
                </TableCell>
                <TableCell className="text-right">{c.entries}</TableCell>
                <TableCell className="text-right">{c.batches}</TableCell>
                <TableCell>
                  {c.verification.valid
                    ? tr("Intact")
                    : tr("Breaks at entry {index} ({reason})", {
                        index: String(c.verification.index),
                        reason: c.verification.reason,
                      })}
                </TableCell>
                <TableCell>{c.batchesValid ? tr("Match") : tr("Mismatch")}</TableCell>
                <TableCell>
                  <Button variant="outline" size="sm" asChild>
                    <a href={`/api/export/registry?ledger=${c.ledger}`}>
                      <Download />
                      {tr("Registry file")}
                    </a>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {canAct && (
          <ActionForm
            working={tr("Saving")}
            action={act.sealAction.bind(null, "registry")}
            submit={tr("Seal open entries into a batch")}
            variant="outline"
          >
            <SelectField
              name="ledger"
              label={tr("Ledger")}
              options={
                actor.isTest
                  ? [{ value: "sandbox", label: tr("Sandbox") }]
                  : [{ value: "main", label: tr("Main ledger") }]
              }
            />
          </ActionForm>
        )}
      </Section>
      <Section
        title={tr("Issuing rules")}
        note={tr(
          "One open unit per plot. No unit without recorded consent. The credited amount is the lower bound, never the estimate. The person who verifies a unit cannot issue it.",
        )}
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
  const locale = await requestLocale();
  const tr = tx(locale);
  const [issued, all] = await Promise.all([listUnits(db, { state: "issued" }), listUnits(db)]);
  return (
    <>
      <Section
        title={tr("Article 6 authorization")}
        note={tr(
          "Authorize an issued unit for international transfer and record the corresponding adjustment Bangladesh will apply. Units used at home need no authorization.",
        )}
      >
        <Notice>
          <p>
            {tr(
              "Under the ministry's notification of 27 June 2024, the A6 DNA Governing Board decides authorization and corresponding adjustments, its Technical Committee reviews each request, and the DNA Secretariat at the Department of Environment issues the letter of authorization. This page records the Board's decision; it does not make it.",
            )}
          </p>
          <p className="mt-2">
            {tr(
              "A mangrove unit cannot be authorized yet. Bangladesh's Standardized Crediting Framework covers solar home systems only, its approved verifiers cover the energy sector only, it admits activities started after 1 January 2021, and no mangrove methodology has been adopted. Source:",
            )}{" "}
            <a
              href="https://doe.gov.bd/pages/biographies/6922dd50933eb65569e1473e"
              className="underline underline-offset-2"
              target="_blank"
              rel="noreferrer"
            >
              {tr("Department of Environment, Article 6 documents")}
            </a>
            {tr(", read 14 December 2026.")}
          </p>
        </Notice>
        <UnitTable
          locale={locale}
          units={issued}
          role="regulator"
          empty={tr("Issued units appear here.")}
        />
        {actor !== null && issued.length > 0 && (
          <ActionForm
            working={tr("Saving")}
            action={act.authorizeAction.bind(null, "regulator")}
            submit={tr("Record authorization")}
          >
            <FieldRow>
              <SelectField name="unit" label={tr("Unit")} options={unitOptions(issued)} />
              <TextField name="letterRef" label={tr("Letter of authorization reference")} />
            </FieldRow>
            <FieldRow>
              <TextField name="acquiringParty" label={tr("Acquiring party")} />
              <SelectField
                name="useType"
                label={tr("Authorized use")}
                options={[
                  { value: "ndc", label: tr("Towards another country's NDC") },
                  { value: "oimp", label: tr("Other international mitigation purposes") },
                ]}
              />
            </FieldRow>
            <FieldRow>
              <SelectField
                name="firstTransfer"
                label={tr("First transfer is defined as")}
                options={[
                  { value: "authorization", label: tr("Authorization") },
                  { value: "issuance", label: tr("Issuance") },
                  { value: "use_or_cancellation", label: tr("Use or cancellation") },
                ]}
              />
              <TextField
                name="adjustment"
                label={tr("Corresponding adjustment")}
                hint={tr("Year and accounting method")}
              />
            </FieldRow>
          </ActionForm>
        )}
      </Section>
      <Section title={tr("All units")}>
        <UnitTable
          locale={locale}
          units={all}
          role="regulator"
          empty={tr("No unit has been proposed yet.")}
        />
      </Section>
    </>
  );
}

// ---------- Buyer ----------

export async function BuyerWork({ db, actor }: { readonly db: Db; readonly actor: Actor | null }) {
  const locale = await requestLocale();
  const tr = tx(locale);
  const available = [
    ...(await listUnits(db, { state: "issued" })),
    ...(await listUnits(db, { state: "authorized" })),
  ];
  return (
    <Section
      title={tr("Available units")}
      note={tr("Each unit links to its plot, validation report and ledger history.")}
    >
      <UnitTable
        locale={locale}
        units={available}
        role="buyer"
        empty={tr(
          "No unit has been issued, so there is nothing to retire. Units appear here once issued.",
        )}
      />
      {actor !== null && available.length > 0 && (
        <ActionForm
          working={tr("Saving")}
          action={act.retireAction.bind(null, "buyer")}
          submit={tr("Retire unit")}
        >
          <FieldRow>
            <SelectField name="unit" label={tr("Unit")} options={unitOptions(available)} />
            <TextField name="beneficiary" label={tr("Retired on behalf of")} />
          </FieldRow>
        </ActionForm>
      )}
    </Section>
  );
}

// ---------- Administrator ----------

export async function AdminWork({ db, actor }: { readonly db: Db; readonly actor: Actor | null }) {
  const locale = await requestLocale();
  const tr = tx(locale);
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
      <legend className="text-sm font-medium">{tr("Roles")}</legend>
      <div className="flex flex-wrap gap-3">
        {CORE_ROLES.map((r) => (
          <label key={r} className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" name="roles" value={r} /> {ROLE_NAME[locale][r]}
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
        <StatsCard label={tr("Accounts")} value={String(shown.length)} icon={Users} />
        <StatsCard label={tr("Stations")} value={String(stats.devices)} icon={Cpu} />
        <StatsCard
          label={tr("Messages in 24 hours")}
          value={fmt(stats.messagesLastDay)}
          icon={ScrollText}
        />
        <StatsCard label={tr("Audit entries")} value={fmt(stats.auditEntries)} icon={ShieldCheck} />
      </div>
      {actor !== null && !actor.isTest && (
        <Section
          title={tr("Waiting to be checked")}
          note={tr(
            "People who signed in on their own and asked to be a landowner or a buyer. Check who they are (land papers or an NGO or Forest Department referral for landowners, a trade licence for buyers) before approving. A refusal needs a reason; the person sees it.",
          )}
        >
          {waiting.length === 0 ? (
            <EmptyState title={tr("Nobody is waiting")}>
              {tr("New requests appear here when someone asks for a role.")}
            </EmptyState>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tr("Name")}</TableHead>
                    <TableHead>{tr("Email")}</TableHead>
                    <TableHead>{tr("Asked to be")}</TableHead>
                    <TableHead>{tr("What they wrote")}</TableHead>
                    <TableHead>{tr("Asked on")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {waiting.map((r) => (
                    <TableRow key={r.userId}>
                      <TableCell>{r.name}</TableCell>
                      <TableCell>{r.email}</TableCell>
                      <TableCell>{ROLE_NAME[locale][r.role]}</TableCell>
                      <TableCell className="max-w-sm whitespace-normal">{r.note}</TableCell>
                      <TableCell>{day(r.requestedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ActionForm
                working={tr("Saving")}
                action={act.decideAccessAction.bind(null, "admin")}
                submit={tr("Save decision")}
              >
                <FieldRow>
                  <SelectField
                    name="request"
                    label={tr("Person")}
                    options={waiting.map((r) => ({
                      value: r.userId,
                      label: `${r.name}, ${ROLE_NAME[locale][r.role]}`,
                    }))}
                  />
                  <SelectField
                    name="decision"
                    label={tr("Decision")}
                    options={[
                      { value: "approved", label: tr("Approve") },
                      { value: "rejected", label: tr("Refuse") },
                    ]}
                  />
                </FieldRow>
                <TextField
                  name="reason"
                  label={tr("Reason for refusing")}
                  required={false}
                  hint={tr("Needed only to refuse. Write it plainly; the person reads it.")}
                />
              </ActionForm>
            </>
          )}
        </Section>
      )}
      <Section
        title={tr("Accounts")}
        note={tr(
          "The administrator manages accounts and stations and has no say over units. Make accounts for auditors, registry officers and regulators here; they then sign in with Google using the same email.",
        )}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Name")}</TableHead>
              <TableHead>{tr("Email")}</TableHead>
              <TableHead>{tr("Roles")}</TableHead>
              <TableHead>{tr("Status")}</TableHead>
              <TableHead>{tr("Id")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((u) => (
              <TableRow key={u.id}>
                <TableCell>{u.name}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{u.roles.map((r) => ROLE_NAME[locale][r]).join(", ")}</TableCell>
                <TableCell>{u.disabled ? tr("Disabled") : tr("Active")}</TableCell>
                <TableCell className="font-mono text-xs">{u.id.slice(0, 8)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {canAct && (
          <div className="grid gap-6 xl:grid-cols-2">
            <ActionForm
              working={tr("Saving")}
              action={act.createUserAction.bind(null, "admin")}
              submit={tr("Create account")}
            >
              <TextField name="name" label={tr("Full name")} />
              <TextField name="email" label={tr("Email")} type="email" />
              {roleBoxes}
            </ActionForm>
            <ActionForm
              working={tr("Saving")}
              action={act.setRolesAction.bind(null, "admin")}
              submit={tr("Save roles")}
              variant="outline"
            >
              <SelectField
                name="user"
                label={tr("Account")}
                options={shown.map((u) => ({ value: u.id, label: u.name }))}
              />
              {roleBoxes}
            </ActionForm>
            <ActionForm
              working={tr("Saving")}
              action={act.issuePasswordAction.bind(null, "admin")}
              submit={tr("Give a temporary password")}
              variant="outline"
            >
              <SelectField
                name="user"
                label={tr("Account")}
                options={shown.map((u) => ({ value: u.id, label: u.name }))}
                hint={tr(
                  "For someone who signs in with an email and a password. It is shown once.",
                )}
              />
            </ActionForm>
            <ActionForm
              working={tr("Saving")}
              action={act.setDisabledAction.bind(null, "admin")}
              submit={tr("Apply")}
              variant="outline"
            >
              <SelectField
                name="user"
                label={tr("Account")}
                options={shown.map((u) => ({ value: u.id, label: u.name }))}
              />
              <SelectField
                name="disable"
                label={tr("Change")}
                options={[
                  { value: "true", label: tr("Disable") },
                  { value: "false", label: tr("Enable") },
                ]}
              />
            </ActionForm>
          </div>
        )}
      </Section>
      <Section
        title={tr("Stations")}
        note={tr("Variables a station can report: {list}.", { list: variables })}
      >
        {devices.length === 0 ? (
          <EmptyState title={tr("No station registered")}>
            {tr("Register a station with its public key below.")}
          </EmptyState>
        ) : (
          <p className="text-sm">
            {tr("{count} stations. See", { count: devices.length })}{" "}
            <Link href="/dashboard/admin/readings" className="text-primary hover:underline">
              {tr("stations and readings")}
            </Link>
            .
          </p>
        )}
        {canAct && (
          <div className="grid gap-6 xl:grid-cols-2">
            <ActionForm
              working={tr("Saving")}
              action={act.registerDeviceAction.bind(null, "admin")}
              submit={tr("Register station")}
            >
              <FieldRow>
                <TextField name="id" label={tr("Station id")} />
                <TextField name="label" label={tr("Label")} />
              </FieldRow>
              <FieldRow>
                <SelectField name="site" label={tr("Site")} options={siteOptions} />
                <TextField name="plot" label={tr("Plot code")} required={false} />
              </FieldRow>
              <TextField
                name="variables"
                label={tr("Variables")}
                hint={tr("Comma separated, for example: water_level, salinity")}
              />
              <AreaField
                name="publicKey"
                label={tr("Public key")}
                hint={tr("Ed25519, SPKI DER in base64. The private key never leaves the station.")}
              />
            </ActionForm>
            <ActionForm
              working={tr("Saving")}
              action={act.addStationAction.bind(null, "admin")}
              submit={tr("Add feed station")}
            >
              <FieldRow>
                <TextField name="id" label={tr("Station id")} />
                <TextField name="label" label={tr("Label")} />
              </FieldRow>
              <FieldRow>
                <SelectField name="site" label={tr("Site")} options={siteOptions} />
                <TextField name="plot" label={tr("Plot code")} />
              </FieldRow>
              <TextField
                name="variables"
                label={tr("Variables")}
                defaultValue="water_level, salinity, water_temperature"
              />
            </ActionForm>
          </div>
        )}
        {canAct && devices.length > 0 && (
          <div className="grid gap-6 xl:grid-cols-2">
            <ActionForm
              working={tr("Saving")}
              action={act.calibrationAction.bind(null, "admin")}
              submit={tr("Record calibration")}
            >
              <FieldRow>
                <SelectField
                  name="device"
                  label={tr("Station")}
                  options={devices.map((d) => ({ value: d.id, label: d.id }))}
                />
                <TextField name="variable" label={tr("Variable")} />
              </FieldRow>
              <FieldRow>
                <TextField
                  name="offset"
                  label={tr("Offset")}
                  type="number"
                  step="any"
                  defaultValue="0"
                />
                <TextField
                  name="scale"
                  label={tr("Scale")}
                  type="number"
                  step="any"
                  defaultValue="1"
                />
              </FieldRow>
              <FieldRow>
                <TextField name="reference" label={tr("Reference instrument")} />
                <TextField name="certificate" label={tr("Certificate")} />
              </FieldRow>
              <FieldRow>
                <TextField name="performedAt" label={tr("Done on")} type="datetime-local" />
                <TextField name="validUntil" label={tr("Valid until")} type="datetime-local" />
              </FieldRow>
            </ActionForm>
            <ActionForm
              working={tr("Saving")}
              action={act.retireDeviceAction.bind(null, "admin")}
              submit={tr("Retire station")}
              variant="destructive"
            >
              <SelectField
                name="device"
                label={tr("Station")}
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
          title={tr("Clear feed and sandbox records")}
          note={tr(
            "Removes feed stations with their readings and alerts, and the whole sandbox ledger. The main ledger and the audit log are kept, and this run is written to the audit log.",
          )}
        >
          <ActionForm
            working={tr("Saving")}
            action={act.purgeAction.bind(null, "admin")}
            submit={tr("Clear records")}
            variant="destructive"
          >
            <TextField name="confirm" label={tr("Type DELETE to confirm")} />
          </ActionForm>
        </Section>
      )}
    </>
  );
}
