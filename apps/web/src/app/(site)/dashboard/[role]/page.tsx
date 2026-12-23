import { ask } from "@carbon-iq/assistant";
import { ledgerOverview, type LedgerOverview } from "@carbon-iq/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bot, Calculator, Map as MapIcon, Percent } from "lucide-react";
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
import { soldPlots } from "@/lib/server/sold";
import { OverviewExtra } from "@/components/workspace/overview-extra";
import { OverviewCharts } from "@/components/workspace/overview-charts";
import { LoopPanel } from "@/components/workspace/loop-panel";
import { LandownerWork } from "@/components/workspace/landowner-view";
import { PlotForecast } from "@/components/workspace/plot-forecast";
import { evidence } from "@/lib/assistant-evidence";
import { percent, report, whole } from "@/lib/estimates";
import { read } from "@/lib/server/db";
import { currentActor, requireWorkspace } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import { roleName } from "@/lib/messages/shell";
import { tx, type Tr } from "@/lib/messages/workspace";
import { landownerText } from "@/lib/messages/landowner";
import { sessionAccount } from "@/lib/server/session";
import { isRole, ROLES, type RoleKey } from "@/lib/site-roles";

export const dynamic = "force-dynamic";

interface Props {
  readonly params: Promise<{ role: string }>;
  readonly searchParams: Promise<{ plot?: string | string[] }>;
}

/** Questions a farmer can send to the assistant in one tap. The wording asks for plain Bangla. */
const EXPLAIN = [
  {
    label: "How my plot's carbon is worked out",
    question: "সহজ ভাষায় বুঝিয়ে বলুন, একটা প্লটের কার্বনের হিসাব এই সাইটে কীভাবে হয়?",
  },
  {
    label: "Why the credit is lower than the estimate",
    question: "WT1P3SP1 প্লটে ক্রেডিট অনুমানের চেয়ে কম কেন? খুব সহজ ভাষায় বলুন।",
  },
  {
    label: "What my plot could give in 20 years",
    question: "২০ বছর পর ক্রেডিট কত হবে? খুব সহজ ভাষায় বলুন।",
  },
  {
    label: "What the bound and the haircut mean",
    question: "নিচের সীমা আর haircut মানে কী? সহজ ভাষায় বুঝিয়ে বলুন।",
  },
] as const;

function SiteTable({ sort, tr }: { readonly sort: "coverage" | "name"; readonly tr: Tr }) {
  const rows = [...report.sites].sort((a, b) =>
    sort === "coverage" ? a.coverage - b.coverage : a.site.localeCompare(b.site),
  );
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{tr("Site")}</TableHead>
          <TableHead className="text-right">{tr("Plots")}</TableHead>
          <TableHead className="text-right">{tr("Bound held")}</TableHead>
          <TableHead className="text-right">{tr("Typical haircut")}</TableHead>
          <TableHead>{tr("Basis")}</TableHead>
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

function Largest({ tr }: { readonly tr: Tr }) {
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
          <Split
            estimate={p.point}
            lower={p.lower}
            label={tr("Plot {id}", { id: p.id })}
            keptAs={tr("creditable")}
            withheldAs={tr("withheld")}
          />
        </div>
      ))}
    </div>
  );
}

function Assistant({ question, tr }: { readonly question: string; readonly tr: Tr }) {
  const answer = ask(question, evidence);
  return (
    <Section
      title={tr("Assistant")}
      note={tr(
        "Every answer is a read-only lookup with a citation. It cannot issue, change or retire anything.",
      )}
    >
      <div className="space-y-2 rounded-lg bg-sidebar p-4 text-sidebar-foreground">
        <p className="text-sm font-medium text-sidebar-primary">{question}</p>
        <p>{answer.text}</p>
        <p className="text-xs text-sidebar-foreground/70">
          {answer.citations.length > 0
            ? tr("Cited: {list}.", { list: answer.citations.join(", ") }) + " "
            : ""}
          {tr("Rule-based answer, no language model connected yet. Answers are in English.")}
        </p>
      </div>
      <Button variant="outline" asChild className="w-fit">
        <Link href={`/assistant?q=${encodeURIComponent(question)}`}>
          {tr("Ask your own question")}
        </Link>
      </Button>
    </Section>
  );
}

async function Body({ role, plot }: { readonly role: RoleKey; readonly plot: string | null }) {
  const tr = tx(await requestLocale());
  // The workspace and the overview figures are read together, not one after the other.
  const [outcome, overviewRead] = await Promise.all([
    read(async (db) => ({ db, actor: await currentActor(db, role) })),
    read((db) => ledgerOverview(db, "main")),
  ]);
  const overview: LedgerOverview | null = overviewRead.ok ? overviewRead.value : null;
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
      {readOnly && (
        <ReadOnlyNotice role={roleName(locale, role, ROLES[role].label)} signedIn={signedIn} />
      )}
      {outcome.ok && (
        <LoopPanel role={role} db={outcome.value.db} actor={outcome.value.actor} locale={locale} />
      )}
      <OverviewCharts role={role} overview={overview} tr={tr} />
      <OverviewExtra marks={await soldPlots()} />
      {role === "auditor" && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Section
            title={tr("Review queue")}
            note={tr(
              "Sites where the lower bound held for fewer than nine plots in ten when the site was left out of the model ({count} sites). Start here.",
              { count: weak },
            )}
          >
            <SiteTable tr={tr} sort="coverage" />
          </Section>
          <Section
            title={tr("Largest withheld")}
            note={tr(
              "Plots with the biggest gap between the estimate and what a credit could use.",
            )}
          >
            <Largest tr={tr} />
          </Section>
        </div>
      )}
      {role === "regulator" && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatsCard label={tr("Sites")} value={String(report.overall.sites)} icon={MapIcon} />
          <StatsCard
            label={tr("Plots with a bound")}
            value={whole(report.overall.plots)}
            icon={Calculator}
          />
          <StatsCard
            label={tr("Bound held")}
            value={percent(report.overall.coverage)}
            icon={Percent}
          />
          <StatsCard
            label={tr("Typical haircut")}
            value={percent(report.overall.medianHaircut)}
            icon={Percent}
          />
        </div>
      )}
      <details className="rounded-xl border bg-card p-4" open={role === "admin"}>
        <summary className="cursor-pointer font-medium">{tr("More tools (optional)")}</summary>
        <div className="mt-4 space-y-6">{work}</div>
      </details>
      {role === "regulator" && (
        <Section title={tr("Reliability by site")}>
          <SiteTable tr={tr} sort="name" />
        </Section>
      )}
      {role === "buyer" && (
        <Section
          title={tr("Where units could come from")}
          note={tr(
            "Surveyed sites with a modelled bound. These are plots, not units, and none is for sale.",
          )}
        >
          <SiteTable tr={tr} sort="name" />
        </Section>
      )}
      {role === "landowner" && <PlotForecast plot={plot} tr={tr} />}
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
          <div className="mt-4 space-y-2">
            <p className="text-sm font-medium">
              {tr("Ask the assistant to explain in simple words")}
            </p>
            <div className="flex flex-wrap gap-2">
              {EXPLAIN.map((e) => (
                <Button key={e.label} variant="outline" size="sm" asChild>
                  <Link href={`/assistant?q=${encodeURIComponent(e.question)}`}>
                    <Bot /> {tr(e.label)}
                  </Link>
                </Button>
              ))}
            </div>
          </div>
        </Section>
      )}
    </>
  );
}

export default async function RoleDashboard({ params, searchParams }: Props) {
  const { role } = await params;
  const asked = (await searchParams).plot;
  const plot = typeof asked === "string" ? asked.toUpperCase() : null;
  if (!isRole(role)) notFound();
  await requireWorkspace(role);
  const config = ROLES[role];
  const locale = await requestLocale();
  const t = landownerText(locale);
  const tr = tx(locale);

  return (
    <div lang={locale} className="space-y-6">
      {role === "landowner" ? (
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">{t.title}</h1>
          <p className="max-w-3xl text-muted-foreground">{t.lead}</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">
            {roleName(locale, role, config.label)}
          </h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <BasisBadge basis="Measured" /> {tr("survey")}
            <BasisBadge basis="Estimated" /> {tr("model")}
            <BasisBadge basis="Simulated" /> {tr("simulator only")}
          </p>
        </div>
      )}
      <Body role={role} plot={plot} />
      {role !== "landowner" && <Assistant tr={tr} question={config.question} />}
    </div>
  );
}
