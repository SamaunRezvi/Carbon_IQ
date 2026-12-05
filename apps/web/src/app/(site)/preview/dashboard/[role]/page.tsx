import { ask } from "@carbon-iq/assistant";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  BadgeCheck,
  Calculator,
  ClipboardList,
  Map as MapIcon,
  Percent,
  ScrollText,
  ShieldAlert,
  Stamp,
} from "lucide-react";
import { BasisBadge, EmptyState, Split, StatsCard } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { evidence } from "@/lib/assistant-evidence";
import { percent, report, whole } from "@/lib/estimates";
import { isRole, ROLES, type RoleKey } from "@/lib/site-roles";

interface Props {
  readonly params: Promise<{ role: string }>;
}

function Section({
  title,
  note,
  children,
}: {
  readonly title: string;
  readonly note?: string;
  readonly children: ReactNode;
}) {
  return (
    <Card className="gap-4 p-6">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {note !== undefined && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </Card>
  );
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
              href={`/preview/twin?plot=${p.id}`}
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

function Body({ role }: { readonly role: RoleKey }) {
  const weak = report.sites.filter((s) => s.coverage < 0.9).length;

  if (role === "auditor") {
    return (
      <>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatsCard
            label="Plots with a bound"
            value={whole(report.overall.plots)}
            icon={Calculator}
          />
          <StatsCard label="Sites to check first" value={String(weak)} icon={ShieldAlert} />
          <StatsCard
            label="Typical haircut"
            value={percent(report.overall.medianHaircut)}
            icon={Percent}
          />
          <StatsCard label="Reviews signed" value="0" icon={BadgeCheck} />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Section
            title="Review queue"
            note="Sites where the lower bound held for fewer than nine plots in ten when the site was left out of the model. Start here."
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
      </>
    );
  }
  if (role === "landowner") {
    return (
      <>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatsCard label="Projects" value="0" icon={ClipboardList} />
          <StatsCard label="Plots under review" value="0" icon={BadgeCheck} />
          <StatsCard label="Units issued" value="0" icon={Stamp} />
        </div>
        <Section title="My projects">
          <EmptyState title="No project registered">
            Registering a plot needs a signed-in account, the plot boundary and a consent record.
            Until accounts exist, nothing can be registered here.
          </EmptyState>
        </Section>
        <Section
          title="What you provide"
          note="Three things, each checked by a different person: the plot boundary, written consent from everyone with a claim to the land, and how the benefit is shared."
        >
          <Button variant="outline" asChild className="w-fit">
            <Link href="/map">
              <MapIcon /> See surveyed plots on the map
            </Link>
          </Button>
        </Section>
      </>
    );
  }
  if (role === "registry") {
    return (
      <>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatsCard label="Units issued" value="0" icon={Stamp} />
          <StatsCard label="Waiting for a signed review" value="0" icon={BadgeCheck} />
          <StatsCard label="Retired" value="0" icon={ScrollText} />
        </div>
        <Section title="Ledger">
          <EmptyState title="No units on the ledger">
            A unit appears here only after an auditor signs the review of a plot. The sandbox ledger
            shows how the chain behaves when an entry is tampered with.
          </EmptyState>
          <Button variant="outline" asChild className="w-fit">
            <Link href="/ledger">Open the sandbox ledger</Link>
          </Button>
        </Section>
        <Section
          title="Issuing rules"
          note="One open unit per plot. No unit without a recorded consent. The credited amount is the lower bound, never the estimate. The person who signs a review cannot issue the unit."
        >
          <></>
        </Section>
      </>
    );
  }
  if (role === "regulator") {
    return (
      <>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatsCard label="Sites" value={String(report.overall.sites)} icon={MapIcon} />
          <StatsCard
            label="Plots with a bound"
            value={whole(report.overall.plots)}
            icon={Calculator}
          />
          <StatsCard label="Bound held" value={percent(report.overall.coverage)} icon={Percent} />
          <StatsCard label="Units issued" value="0" icon={Stamp} />
        </div>
        <Section title="Reliability by site">
          <SiteTable sort="name" />
        </Section>
      </>
    );
  }
  return (
    <>
      <Section title="Available units">
        <EmptyState title="Nothing to buy yet">
          No unit has been issued, so there is nothing to book. When units exist, each one shows its
          plot, the method, the amount withheld and its audit history before you ask to buy.
        </EmptyState>
      </Section>
      <Section
        title="Where units could come from"
        note="Surveyed sites with a modelled bound. These are plots, not units, and none is for sale."
      >
        <SiteTable sort="name" />
      </Section>
    </>
  );
}

export default async function RoleDashboard({ params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  const config = ROLES[role];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{config.label}</h1>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <BasisBadge basis="Measured" /> survey
          <BasisBadge basis="Estimated" /> model
          <BasisBadge basis="Simulated" /> simulator only
        </p>
      </div>
      <Body role={role} />
      <Assistant question={config.question} />
    </div>
  );
}
