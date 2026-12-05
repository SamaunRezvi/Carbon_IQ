import { ask } from "@carbon-iq/assistant";
import Link from "next/link";
import type { ReactNode } from "react";
import { Chip, Empty, Kpi, Shell, Split, type NavItem } from "../../../components/preview/parts";
import { evidence } from "../../../lib/assistant-evidence";
import { percent, report, whole } from "../../../lib/estimates";

const ROLES = ["auditor", "landowner", "registry", "regulator", "buyer"] as const;
type Role = (typeof ROLES)[number];

interface Config {
  readonly label: string;
  readonly title: string;
  readonly nav: readonly string[];
  readonly question: string;
}

const CONFIG: Record<Role, Config> = {
  auditor: {
    label: "Verifier or auditor",
    title: "Review queue",
    nav: ["Review queue", "Largest withheld", "Assistant"],
    question: "How reliable is the bound at Mirsharai?",
  },
  landowner: {
    label: "Landowner or project holder",
    title: "My projects",
    nav: ["My projects", "What you provide", "Assistant"],
    question: "Why is the credit lower than the estimate for WT1P3SP1?",
  },
  registry: {
    label: "Registry officer",
    title: "Registry",
    nav: ["Ledger", "Issuing rules", "Assistant"],
    question: "Is the ledger intact? Verify it.",
  },
  regulator: {
    label: "Regulator",
    title: "National overview",
    nav: ["Reliability by site", "Assistant"],
    question: "How reliable is the bound at Mirsharai?",
  },
  buyer: {
    label: "Buyer or stakeholder",
    title: "Available units",
    nav: ["Available units", "Where units could come from", "Assistant"],
    question: "Convert 10 tonnes of carbon to CO2",
  },
};

const slug = (s: string): string => s.toLowerCase().replaceAll(" ", "-");

interface Props {
  readonly searchParams: Promise<{ role?: string }>;
}

function Section({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  return (
    <section className="pv-card" id={slug(name)} aria-labelledby={`h-${slug(name)}`}>
      <h2 id={`h-${slug(name)}`}>{name}</h2>
      {children}
    </section>
  );
}

function SiteTable({ sort }: { readonly sort: "coverage" | "name" }) {
  const rows = [...report.sites].sort((a, b) =>
    sort === "coverage" ? a.coverage - b.coverage : a.site.localeCompare(b.site),
  );
  return (
    <table className="pv-table">
      <thead>
        <tr>
          <th scope="col">Site</th>
          <th scope="col" className="pv-num">
            Plots
          </th>
          <th scope="col" className="pv-num">
            Bound held
          </th>
          <th scope="col" className="pv-num">
            Typical haircut
          </th>
          <th scope="col">Basis</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.site}>
            <th scope="row">{s.site}</th>
            <td className="pv-num">{s.plots}</td>
            <td className="pv-num">{percent(s.coverage)}</td>
            <td className="pv-num">{percent(s.medianHaircut)}</td>
            <td>
              <Chip basis="Estimated" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Largest() {
  const bySite = new Map<string, (typeof report.plots)[number]>();
  for (const p of [...report.plots].sort((a, b) => b.point - b.lower - (a.point - a.lower))) {
    if (!bySite.has(p.site)) bySite.set(p.site, p);
  }
  const top = [...bySite.values()].slice(0, 4);
  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {top.map((p) => (
        <div key={p.id} style={{ display: "grid", gap: "0.3rem" }}>
          <span>
            <Link className="pv-id" href={`/preview/twin?plot=${p.id}`}>
              {p.id}
            </Link>{" "}
            , {p.site}
          </span>
          <Split estimate={p.point} lower={p.lower} label={`Plot ${p.id}`} />
        </div>
      ))}
    </div>
  );
}

function Assistant({ question }: { readonly question: string }) {
  const answer = ask(question, evidence);
  return (
    <div className="pv-answer">
      <q>{question}</q>
      <p>{answer.text}</p>
      <small>
        {answer.citations.length > 0
          ? `Cited: ${answer.citations.join(", ")}.`
          : "No record cited."}{" "}
        Rule-based answer, no language model connected yet.{" "}
        <Link href={`/assistant?q=${encodeURIComponent(question)}`}>Ask your own question</Link>
      </small>
    </div>
  );
}

export default async function DeskPage({ searchParams }: Props) {
  const { role: asked } = await searchParams;
  const role: Role = ROLES.find((r) => r === asked) ?? "auditor";
  const c = CONFIG[role];
  const weak = report.sites.filter((s) => s.coverage < 0.9).length;

  const nav: NavItem[] = [
    ...c.nav.map((n, i) => ({ label: n, href: `#${slug(n)}`, current: i === 0 })),
    ...ROLES.filter((r) => r !== role).map((r) => ({
      label: `View as ${CONFIG[r].label.toLowerCase()}`,
      href: `/preview/desk?role=${r}`,
    })),
  ];

  let body: ReactNode;
  if (role === "auditor") {
    body = (
      <>
        <dl className="pv-kpis">
          <Kpi label="Plots with a bound" value={whole(report.overall.plots)} note="Estimated" />
          <Kpi label="Sites to look at first" value={String(weak)} note="Bound held under 90%" />
          <Kpi
            label="Typical haircut"
            value={percent(report.overall.medianHaircut)}
            note="Share withheld"
          />
          <Kpi label="Reviews signed" value="0" note="None exist yet" />
        </dl>
        <div className="pv-grid">
          <Section name="Review queue">
            <p>
              Sites where the lower bound held for fewer than nine plots in ten when that site was
              left out of the model. Start here.
            </p>
            <SiteTable sort="coverage" />
          </Section>
          <Section name="Largest withheld">
            <p>Plots with the biggest gap between the estimate and what a credit could use.</p>
            <Largest />
          </Section>
        </div>
      </>
    );
  } else if (role === "landowner") {
    body = (
      <>
        <Section name="My projects">
          <Empty title="No project registered">
            Registering a plot needs a signed-in account, the plot boundary and a consent record.
            Until accounts exist, nothing can be registered here.
          </Empty>
        </Section>
        <Section name="What you provide">
          <p>
            Three things, each checked by a different person: the plot boundary, written consent
            from everyone with a claim to the land, and how the benefit is shared.
          </p>
        </Section>
      </>
    );
  } else if (role === "registry") {
    body = (
      <>
        <dl className="pv-kpis">
          <Kpi label="Units issued" value="0" note="Ledger is a sandbox" />
          <Kpi label="Waiting for a signed review" value="0" note="None exist yet" />
          <Kpi label="Retired" value="0" note="With certificate" />
        </dl>
        <Section name="Ledger">
          <Empty title="No units on the ledger">
            A unit appears here only after an auditor signs the review of a plot. The sandbox ledger
            on the existing Ledger page shows how the chain behaves under tampering.
          </Empty>
        </Section>
        <Section name="Issuing rules">
          <p>
            One open unit per plot. No unit without a recorded consent. The credited amount is the
            lower bound, never the estimate. The person who signs a review cannot issue the unit.
          </p>
        </Section>
      </>
    );
  } else if (role === "regulator") {
    body = (
      <>
        <dl className="pv-kpis">
          <Kpi label="Sites" value={String(report.overall.sites)} note="Estimated" />
          <Kpi label="Plots with a bound" value={whole(report.overall.plots)} note="Estimated" />
          <Kpi
            label="Bound held"
            value={percent(report.overall.coverage)}
            note="Across all sites"
          />
          <Kpi label="Units issued" value="0" note="Ledger is a sandbox" />
        </dl>
        <Section name="Reliability by site">
          <SiteTable sort="name" />
        </Section>
      </>
    );
  } else {
    body = (
      <>
        <Section name="Available units">
          <Empty title="Nothing to buy yet">
            No unit has been issued, so there is nothing to book. When units exist, each one shows
            its plot, the method, the amount withheld and its audit history before you ask to buy.
          </Empty>
        </Section>
        <Section name="Where units could come from">
          <p>
            Surveyed sites with a modelled bound. These are plots, not units, and none is for sale.
          </p>
          <SiteTable sort="name" />
        </Section>
      </>
    );
  }

  return (
    <Shell title={c.title} kicker={c.label} nav={nav}>
      <p className="pv-who">
        <span>
          <Chip basis="Measured" /> from the survey
        </span>
        <span>
          <Chip basis="Estimated" /> from the model
        </span>
        <span>
          <Chip basis="Simulated" /> from the simulator only
        </span>
      </p>
      {body}
      <Section name="Assistant">
        <p>
          Every answer is a read-only lookup with a citation. It cannot issue, change or retire
          anything.
        </p>
        <Assistant question={c.question} />
      </Section>
    </Shell>
  );
}
