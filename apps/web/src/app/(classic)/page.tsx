import { runScoreboard } from "@carbon-iq/simulator";
import Link from "next/link";
import { report } from "../../lib/estimates";
import { plots } from "../../lib/plots";
import { simRecords } from "../../lib/sim-records";

const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;
const million = (v: number): string => `${(v / 1_000_000).toFixed(1)}M`;

const NAV = [
  { href: "/map", label: "Map" },
  { href: "/estimates", label: "Estimates" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/twin", label: "Plot twin" },
  { href: "/ledger", label: "Ledger" },
  { href: "/simulator", label: "Simulator" },
  { href: "/assistant", label: "Assistant" },
] as const;

const STEPS = [
  {
    title: "Measure",
    text: "Field plots record tree size, stand age and position. The data comes from a public survey, with its source and licence kept next to every figure.",
  },
  {
    title: "Estimate with a bound",
    text: "A model predicts each plot for a site it has not seen. The credit is the lower bound of that estimate, never the estimate itself.",
  },
  {
    title: "Record",
    text: "Each credit unit goes on a hash-chained ledger. One open unit per plot, and no issue without a recorded consent.",
  },
  {
    title: "Verify",
    text: "Anyone can re-check the chain. If one past entry is changed, every later hash breaks, and the page shows where.",
  },
] as const;

const ROOMS = [
  {
    href: "/map",
    title: "Map",
    text: "Every surveyed plot on a real map, with its site, age and tidal position.",
  },
  {
    href: "/estimates",
    title: "Estimates",
    text: "The estimate, the lower bound and the share withheld for each plot, with reliability by site.",
  },
  {
    href: "/dashboard",
    title: "Dashboard",
    text: "Charts of reliability, calibration and the evidence base. Every chart has its data table and export.",
  },
  {
    href: "/twin",
    title: "Plot twin",
    text: "A surveyed plot rebuilt in 3D from the diameter and height of each measured tree, next to its estimate and credit.",
  },
  {
    href: "/ledger",
    title: "Ledger",
    text: "Try to tamper with an entry and watch the check fail. Credit rules are tested live.",
  },
  {
    href: "/simulator",
    title: "Attack simulator",
    text: "Dishonest submissions are sent through the platform's checks. What got through is shown on purpose.",
  },
  {
    href: "/assistant",
    title: "Auditor assistant",
    text: "Ask about a plot, a site or a rule. Every figure comes from a lookup and every claim cites its source.",
  },
] as const;

export default function HomePage() {
  const point = report.plots.reduce((a, p) => a + p.point, 0);
  const lower = report.plots.reduce((a, p) => a + p.lower, 0);
  const keptShare = point === 0 ? 0 : lower / point;
  const weakest = Math.min(...report.sites.map((s) => s.coverage));
  const board = runScoreboard(simRecords, 2026);
  const injected = board.rows.reduce((a, r) => a + r.injected, 0);
  const missed = board.rows.reduce((a, r) => a + r.missed, 0);

  return (
    <div className="home">
      <header className="home-bar">
        <Link href="/" className="home-brand">
          Carbon_IQ
        </Link>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
      </header>

      <section className="hero">
        <p className="eyebrow">Carbon accounting for Bangladesh, built for auditors</p>
        <h1>Carbon credits an auditor can check.</h1>
        <p className="hero-lede">
          Carbon_IQ credits only what the evidence supports. Each credit is the conservative end of
          an estimate, calibrated on sites the model has never seen, and every step can be
          re-checked.
        </p>
        <p className="hero-actions">
          <Link href="/dashboard" className="button">
            Open the dashboard
          </Link>
          <Link href="/assistant" className="button quiet">
            Ask the assistant
          </Link>
        </p>

        <figure className="bars" aria-label="Estimate against creditable amount">
          <figcaption>
            Across all {report.overall.plots} modelled plots, the estimate is {million(point)} and
            only {million(lower)} ({pct(keptShare)}) is creditable.
          </figcaption>
          <svg
            viewBox="0 0 600 92"
            role="img"
            aria-label="Bar of the estimate with the creditable part in green"
          >
            <rect x="0" y="6" width="600" height="34" fill="#0072b2" />
            <text x="8" y="29" fill="#fff" fontSize="15">
              Estimate {million(point)}
            </text>
            <rect x="0" y="52" width={600 * keptShare} height="34" fill="#1f5c46" />
            <rect
              x={600 * keptShare}
              y="52"
              width={600 * (1 - keptShare)}
              height="34"
              fill="#e69f00"
            />
            <text x="8" y="75" fill="#fff" fontSize="15">
              Creditable {million(lower)}
            </text>
            <text x={600 * keptShare + 8} y="75" fill="#1b2a24" fontSize="15">
              Withheld on purpose
            </text>
          </svg>
          <p className="muted">
            Units are the stand structure index (cm2 m), which describes tree size. It is not yet a
            carbon amount.
          </p>
        </figure>
      </section>

      <section className="band">
        <h2>The numbers on this site are real</h2>
        <dl className="tiles">
          <div>
            <dt>Plots modelled</dt>
            <dd>{report.overall.plots}</dd>
          </div>
          <div>
            <dt>Sites</dt>
            <dd>{report.overall.sites}</dd>
          </div>
          <div>
            <dt>Bound held (target {pct(report.level)})</dt>
            <dd>{pct(report.overall.coverage)}</dd>
          </div>
          <div>
            <dt>Median share withheld</dt>
            <dd>{pct(report.overall.medianHaircut)}</dd>
          </div>
          <div>
            <dt>Credit units issued</dt>
            <dd>0</dd>
          </div>
        </dl>
        <p className="muted">
          No credit has been issued. Issuing needs a recorded consent and a verified ledger, and
          neither exists for real plots yet.
        </p>
      </section>

      <section>
        <h2>How a credit is decided</h2>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.title}>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2>Look around</h2>
        <ul className="rooms">
          {ROOMS.map((r) => (
            <li key={r.href}>
              <Link href={r.href}>
                <h3>{r.title}</h3>
                <p>{r.text}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="band honest">
        <h2>What it does not do, said up front</h2>
        <ul>
          <li>
            The modelled value is a tree size index, not carbon. Turning it into carbon needs
            species equations and wood density, which are not applied yet.
          </li>
          <li>
            The bound held for {pct(report.overall.coverage)} of plots against a {pct(report.level)}{" "}
            target. At the weakest site it held for {pct(weakest)}.
          </li>
          <li>
            The estimates cover {report.overall.sites} mangrove plantation sites. They do not apply
            to natural forest or to land without planting records.
          </li>
          <li>
            In the attack simulator, {pct(injected === 0 ? 0 : missed / injected)} of{" "}
            {injected.toLocaleString("en")} dishonest submissions got through unflagged. Small value
            changes are the hardest to catch.
          </li>
          <li>The assistant runs on fixed rules. No language model is connected yet.</li>
        </ul>
      </section>

      <section>
        <h2>Where the data comes from</h2>
        <p>
          {plots.source.title}, {plots.source.attribution} Licence recorded as{" "}
          {plots.source.licence}. Files are checked against their checksums on import.{" "}
          <a href={plots.source.url}>Open the dataset</a>
        </p>
        <p className="muted">
          {plots.source.excluded} subplots were set aside because their coordinates are about 100 km
          from their own transect. They are reported, not corrected.
        </p>
      </section>

      <footer className="home-foot">
        <span>Carbon_IQ. Under development.</span>
        <a href="https://github.com/SamaunRezvi/Carbon_IQ">Source code</a>
      </footer>
    </div>
  );
}
