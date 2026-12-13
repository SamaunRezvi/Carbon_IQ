import Link from "next/link";
import {
  freePlots,
  listUnits,
  ownerProjects,
  type Actor,
  type Db,
  type UnitSummary,
} from "@carbon-iq/db";
import { BadgeCheck, CheckCircle2, ClipboardList, Circle, Stamp } from "lucide-react";
import * as act from "@/app/(site)/dashboard/[role]/actions";
import { EmptyState, StatsCard } from "@/components/site/bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Locale } from "@/lib/i18n";
import { landownerText, stateName } from "@/lib/messages/landowner";
import { ActionForm } from "./action-form";
import { AreaField, FieldRow, SelectField, TextField } from "./fields";
import { Notice, Section } from "./notices";
import { StateBadge } from "./state-badge";
import { quantityText } from "./tables";

type Text = ReturnType<typeof landownerText>;

/** The date in Bangladesh, so a change made after midnight there is not shown a day early. */
const dhakaDay = (iso: string): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date(iso));

function Steps({
  t,
  done,
}: {
  readonly t: Text;
  readonly done: readonly [boolean, boolean, boolean];
}) {
  const rows: readonly { title: string; ok: boolean | null; note: string }[] = [
    { title: t.step1, ok: done[0], note: t.step1Done },
    { title: t.step2, ok: done[1], note: t.step2Done },
    { title: t.step3, ok: done[2], note: t.step3Done },
    { title: t.step4, ok: null, note: t.step4Hint },
  ];
  return (
    <ol className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.title} className="flex gap-3">
          {r.ok === true ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : (
            <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
          <div>
            <p className="font-medium">
              {i + 1}. {r.title}
              {r.ok !== null && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({r.ok ? t.done : t.todo})
                </span>
              )}
            </p>
            <p className="text-sm text-muted-foreground">{r.ok === false ? "" : r.note}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function UnitList({
  units,
  locale,
  t,
}: {
  readonly units: readonly UnitSummary[];
  readonly locale: Locale;
  readonly t: Text;
}) {
  if (units.length === 0) return <EmptyState title={t.noUnitsTitle}>{t.unitsEmpty}</EmptyState>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t.colUnit}</TableHead>
          <TableHead>{t.colPlot}</TableHead>
          <TableHead>{t.colState}</TableHead>
          <TableHead className="text-right">{t.colQuantity}</TableHead>
          <TableHead>{t.colLedger}</TableHead>
          <TableHead>{t.colUpdated}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {units.map((u) => (
          <TableRow key={u.code}>
            <TableCell>
              <Link
                href={`/dashboard/landowner/units/${u.code}`}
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
              <StateBadge state={u.state} label={stateName(locale, u.state)} />
            </TableCell>
            <TableCell className="text-right">{quantityText(u)}</TableCell>
            <TableCell>
              <Ledger ledger={u.ledger} t={t} />
            </TableCell>
            <TableCell>{dhakaDay(u.updatedAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Ledger({ ledger, t }: { readonly ledger: "main" | "sandbox"; readonly t: Text }) {
  return (
    <Badge
      variant="outline"
      className={ledger === "main" ? "" : "border-dashed text-muted-foreground"}
    >
      {ledger === "main" ? t.mainBook : t.sandboxBook}
    </Badge>
  );
}

export async function LandownerWork({
  db,
  actor,
  locale,
  signedIn,
}: {
  readonly db: Db;
  readonly actor: Actor | null;
  readonly locale: Locale;
  readonly signedIn: boolean;
}) {
  const t = landownerText(locale);
  if (actor === null) {
    return (
      <Section title={t.projectsTitle}>
        <EmptyState title={signedIn ? t.noRoleTitle : t.signInTitle}>
          {signedIn ? t.noRoleBody : t.signInBody}
        </EmptyState>
        <Button asChild className="w-fit">
          <Link href={signedIn ? "/account" : "/sign-in"}>
            {signedIn ? t.noRoleButton : t.signInButton}
          </Link>
        </Button>
      </Section>
    );
  }
  const ledger = actor.isTest ? "sandbox" : "main";
  const [projects, units, plots] = await Promise.all([
    ownerProjects(db, actor.id),
    listUnits(db, { ownerId: actor.id }),
    freePlots(db, ledger),
  ]);
  const projectPlots = projects.flatMap((p) => p.plots.map((pl) => ({ project: p, plot: pl })));
  const allOptions = projectPlots.map(({ project, plot }) => ({
    value: `${project.code}:${plot.code}`,
    label: `${plot.code} (${project.name})`,
  }));
  const askOptions = projectPlots
    .filter(({ plot }) => plot.unit === null)
    .map(({ project, plot }) => ({
      value: `${project.code}:${plot.code}`,
      label: `${plot.code} (${project.name})`,
    }));
  const reviewing = units.filter((u) => ["proposed", "validated", "verified"].includes(u.state));
  const failing = units.filter((u) => u.state === "proposed");
  const issued = units.filter((u) => ["issued", "authorized", "retired"].includes(u.state));
  const hasProject = projects.length > 0;
  const anyGranted = projectPlots.some(({ plot }) => plot.consent === "granted");
  const allGranted = hasProject && projectPlots.every(({ plot }) => plot.consent === "granted");
  const hasUnits = units.length > 0;
  const next = !hasProject
    ? t.nextStart
    : !hasUnits && !anyGranted
      ? t.nextConsent
      : !hasUnits
        ? t.nextAsk
        : failing.length > 0
          ? t.nextFailed
          : issued.length > 0
            ? t.nextIssued
            : t.nextWait;

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t.stepsTitle} note={t.stepsNote}>
          <Steps t={t} done={[hasProject, allGranted, hasUnits]} />
        </Section>
        <Section title={t.nextTitle}>
          <Notice>{next}</Notice>
          <div className="grid grid-cols-3 gap-3">
            <StatsCard
              label={t.statProjects}
              value={String(projects.length)}
              icon={ClipboardList}
            />
            <StatsCard label={t.statReview} value={String(reviewing.length)} icon={BadgeCheck} />
            <StatsCard label={t.statIssued} value={String(issued.length)} icon={Stamp} />
          </div>
        </Section>
      </div>

      <Section title={t.projectsTitle} note={t.projectsNote}>
        {!hasProject ? (
          <EmptyState title={t.noProjectTitle}>{t.noProjectBody}</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.colProject}</TableHead>
                <TableHead>{t.colSite}</TableHead>
                <TableHead>{t.colPlots}</TableHead>
                <TableHead>{t.colLedger}</TableHead>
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
                        <span className="text-muted-foreground">
                          {t.consent}: {t.consentWord[pl.consent] ?? pl.consent}
                        </span>
                        {pl.unit !== null && <span className="font-mono"> {pl.unit}</span>}
                      </span>
                    ))}
                  </TableCell>
                  <TableCell>
                    <Ledger ledger={p.ledger} t={t} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title={t.regTitle} note={t.regNote}>
          {plots.length === 0 ? (
            <Notice>{t.regNoPlots}</Notice>
          ) : (
            <ActionForm
              action={act.registerProjectAction.bind(null, "landowner")}
              submit={t.regSubmit}
              working={t.working}
            >
              <TextField name="name" label={t.regName} hint={t.regNameHint} />
              <div className="space-y-1.5">
                <label htmlFor="f-plots" className="text-sm font-medium">
                  {t.regPlots}
                </label>
                <select
                  id="f-plots"
                  name="plots"
                  multiple
                  required
                  size={8}
                  aria-describedby="f-plots-hint"
                  className="w-full rounded-lg border border-input bg-transparent px-2 py-1 text-sm"
                >
                  {plots.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.code} {p.site} {p.position ?? ""}{" "}
                      {p.age === null ? "" : `${String(p.age)} ${t.yearsWord}`}
                    </option>
                  ))}
                </select>
                <p id="f-plots-hint" className="text-xs text-muted-foreground">
                  {t.regPlotsHint}
                </p>
              </div>
            </ActionForm>
          )}
        </Section>

        <Section title={t.consTitle} note={t.consNote}>
          {!hasProject ? (
            <Notice>{t.consFirst}</Notice>
          ) : (
            <ActionForm
              action={act.recordConsentAction.bind(null, "landowner")}
              submit={t.consSubmit}
              working={t.working}
            >
              <SelectField name="target" label={t.consPlot} options={allOptions} />
              <FieldRow>
                <TextField name="partyName" label={t.consParty} />
                <SelectField
                  name="partyRole"
                  label={t.consClaim}
                  options={[
                    { value: "owner", label: t.claimOwner },
                    { value: "co_owner", label: t.claimCoOwner },
                    { value: "tenant", label: t.claimTenant },
                    { value: "community", label: t.claimCommunity },
                  ]}
                />
              </FieldRow>
              <FieldRow>
                <SelectField
                  name="status"
                  label={t.consStatus}
                  options={[
                    { value: "granted", label: t.statusGranted },
                    { value: "pending", label: t.statusPending },
                    { value: "withdrawn", label: t.statusWithdrawn },
                  ]}
                />
                <TextField name="evidenceRef" label={t.consWhere} hint={t.consWhereHint} />
              </FieldRow>
              <AreaField name="recipients" label={t.consShare} hint={t.consShareHint} />
              <AreaField name="documentText" label={t.consText} />
            </ActionForm>
          )}
        </Section>
      </div>

      <Section title={t.askTitle} note={t.askNote}>
        {!hasProject ? (
          <Notice>{t.askFirst}</Notice>
        ) : askOptions.length === 0 ? (
          <Notice>{t.askNone}</Notice>
        ) : (
          <ActionForm
            action={act.proposeUnitAction.bind(null, "landowner")}
            submit={t.askSubmit}
            working={t.working}
          >
            <SelectField name="target" label={t.askPlot} options={askOptions} />
          </ActionForm>
        )}
        {failing.length > 0 && (
          <ActionForm
            action={act.revalidateUnitAction.bind(null, "landowner")}
            submit={t.recheckSubmit}
            working={t.working}
            variant="outline"
          >
            <SelectField
              name="unit"
              label={t.recheckLabel}
              options={failing.map((u) => ({
                value: u.code,
                label: `${u.code} (${u.plotCode}, ${quantityText(u)})`,
              }))}
            />
          </ActionForm>
        )}
      </Section>

      <Section title={t.unitsTitle}>
        <UnitList units={units} locale={locale} t={t} />
        {units.some((u) => u.unit !== "tCO2e") && (
          <p className="text-sm text-muted-foreground">{t.indexNote}</p>
        )}
      </Section>
    </>
  );
}
