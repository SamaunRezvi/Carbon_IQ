import { ask } from "@carbon-iq/assistant";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calculator, Map as MapIcon, Percent } from "lucide-react";
import { BasisBadge, Split, StatsCard } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { DatabaseNotice, ReadOnlyNotice, Section } from "@/components/workspace/notices";
import {
  AdminWork,
  AuditorWork,
  BuyerWork,
  RegistryWork,
  RegulatorWork,
} from "@/components/workspace/role-views";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LandownerWork } from "@/components/workspace/landowner-view";
import { evidence } from "@/lib/assistant-evidence";
import { percent, report, whole } from "@/lib/estimates";
import { read } from "@/lib/server/db";
import { currentActor } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import { landownerText } from "@/lib/messages/landowner";
import { sessionAccount } from "@/lib/server/session";
import { isRole, ROLES, type RoleKey } from "@/lib/site-roles";

export const dynamic = "force-dynamic";

interface Props {
  readonly params: Promise<{ role: string }>;
}

function SiteTable({ sort }: { readonly sort: "coverage" | "name" }) {
  const rows = [...report.sites].sort((a, b) =>
    sort === "coverage" ? a.coverage - b.coverage : a.site.localeCompare(b.site),
  );
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Site</TableHead>
          <TableHead className="text-right">Plots</TableHead>
          <TableHead className="text-right">Bound held</TableHead>
          <TableHead className="text-right">Typical haircut</TableHead>
          <TableHead>Basis</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((s) => (
          <TableRow key={s.site}>
            <TableCell className="font-medium">{s.site}</TableCell>
            <TableCell className="text-right">{s.plots}</TableCell>
            <TableCell className="text-right">{percent(s.coverage)}</TableCell>
            <TableCell className="text-right">{percent(s.medianHaircut)}</TableCell>
            <TableCell>
              <BasisBadge basis="Estimated" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Largest() {
  const bySite = new Map<string, (typeof report.plots)[number]>();
  for (const p of [...report.plots].sort((a, b) => b.point - b.lower - (a.point - a.lower))) {
    if (!bySite.has(p.site)) bySite.set(p.site, p);
  }
  return (
    <div className="space-y-5">
      {[...bySite.values()].slice(0, 4).map((p) => (
        <div key={p.id} className="space-y-1.5">
          <p className="text-sm">
            <Link
              className="font-mono font-medium text-primary hover:underline"
              href={`/twin?plot=${p.id}`}
            >
              {p.id}
            </Link>{" "}
            <span className="text-muted-foreground">{p.site}</span>
          </p>
          <Split estimate={p.point} lower={p.lower} label={`Plot ${p.id}`} />
        </div>
      ))}
    </div>
  );
}

function Assistant({ question }: { readonly question: string }) {
  const answer = ask(question, evidence);
  return (
    <Section
      title="Assistant"
      note="Every answer is a read-only lookup with a citation. It cannot issue, change or retire anything."
    >
      <div className="space-y-2 rounded-lg bg-sidebar p-4 text-sidebar-foreground">
        <p className="text-sm font-medium text-sidebar-primary">{question}</p>
        <p>{answer.text}</p>
        <p className="text-xs text-sidebar-foreground/70">
          {answer.citations.length > 0 ? `Cited: ${answer.citations.join(", ")}. ` : ""}
          Rule-based answer, no language model connected yet.
        </p>
      </div>
      <Button variant="outline" asChild className="w-fit">
        <Link href={`/assistant?q=${encodeURIComponent(question)}`}>Ask your own question</Link>
      </Button>
    </Section>
  );
}

async function Body({ role }: { readonly role: RoleKey }) {
  const outcome = await read(async (db) => ({ db, actor: await currentActor(db, role) }));
  const locale = await requestLocale();
  const signedIn = (await sessionAccount()) !== null;
  const weak = report.sites.filter((s) => s.coverage < 0.9).length;
  const work = (() => {
    if (!outcome.ok) return <DatabaseNotice reason={outcome.reason} />;
    const { db, actor } = outcome.value;
    switch (role) {
      case "landowner":
        return <LandownerWork db={db} actor={actor} locale={locale} signedIn={signedIn} />;
      case "auditor":
        return <AuditorWork db={db} actor={actor} />;
      case "registry":
        return <RegistryWork db={db} actor={actor} />;
      case "regulator":
        return <RegulatorWork db={db} actor={actor} />;
      case "buyer":
        return <BuyerWork db={db} actor={actor} />;
      case "admin":
        return <AdminWork db={db} actor={actor} />;
    }
  })();
  // The landowner page explains this itself, in the visitor's language.
  const readOnly = outcome.ok && outcome.value.actor === null && role !== "landowner";

  return (
    <>
      {readOnly && <ReadOnlyNotice role={ROLES[role].label} signedIn={signedIn} />}
      {role === "auditor" && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Section
            title="Review queue"
            note={`Sites where the lower bound held for fewer than nine plots in ten when the site was left out of the model (${String(weak)} sites). Start here.`}
          >
            <SiteTable sort="coverage" />
          </Section>
          <Section
            title="Largest withheld"
            note="Plots with the biggest gap between the estimate and what a credit could use."
          >
            <Largest />
          </Section>
        </div>
      )}
      {role === "regulator" && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatsCard label="Sites" value={String(report.overall.sites)} icon={MapIcon} />
          <StatsCard
            label="Plots with a bound"
            value={whole(report.overall.plots)}
            icon={Calculator}
          />
          <StatsCard label="Bound held" value={percent(report.overall.coverage)} icon={Percent} />
          <StatsCard
            label="Typical haircut"
            value={percent(report.overall.medianHaircut)}
            icon={Percent}
          />
        </div>
      )}
      {work}
      {role === "regulator" && (
        <Section title="Reliability by site">
          <SiteTable sort="name" />
        </Section>
      )}
      {role === "buyer" && (
        <Section
          title="Where units could come from"
          note="Surveyed sites with a modelled bound. These are plots, not units, and none is for sale."
        >
          <SiteTable sort="name" />
        </Section>
      )}
      {role === "landowner" && (
        <Section
          title={landownerText(locale).provideTitle}
          note={landownerText(locale).provideNote}
        >
          <Button variant="outline" asChild className="w-fit">
            <Link href="/map">
              <MapIcon /> {landownerText(locale).mapLink}
            </Link>
          </Button>
        </Section>
      )}
    </>
  );
}

export default async function RoleDashboard({ params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  const config = ROLES[role];
  const locale = await requestLocale();
  const t = landownerText(locale);

  return (
    <div lang={role === "landowner" ? locale : undefined} className="space-y-6">
      {role === "landowner" ? (
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">{t.title}</h1>
          <p className="max-w-3xl text-muted-foreground">{t.lead}</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{config.label}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <BasisBadge basis="Measured" /> survey
            <BasisBadge basis="Estimated" /> model
            <BasisBadge basis="Simulated" /> simulator only
          </p>
        </div>
      )}
      <Body role={role} />
      {role !== "landowner" && <Assistant question={config.question} />}
    </div>
  );
}
