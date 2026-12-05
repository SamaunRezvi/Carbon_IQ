import Link from "next/link";
import { Split } from "../../components/preview/parts";
import { report, whole } from "../../lib/estimates";
import { plots } from "../../lib/plots";
import { treesOf } from "../../lib/trees";

const SHOWN = "WT5P1SP1";

const ROLES = [
  {
    key: "landowner",
    name: "Landowner or project holder",
    text: "Registers a plot, records consent and benefit share, and follows each plot through review.",
  },
  {
    key: "surveyor",
    name: "Surveyor",
    text: "Measures plots in the field, on a phone, and syncs when the signal returns.",
  },
  {
    key: "auditor",
    name: "Verifier or auditor",
    text: "Checks the evidence behind each estimate, samples plots, and signs or rejects.",
  },
  {
    key: "registry",
    name: "Registry officer",
    text: "Issues units only from signed review, keeps the ledger, handles retirement.",
  },
  {
    key: "regulator",
    name: "Regulator",
    text: "Sees the whole country, the audit trail and the rules, and can suspend a project.",
  },
  {
    key: "buyer",
    name: "Buyer or stakeholder",
    text: "Browses what is available, files a purchase request, retires units and gets a certificate.",
  },
] as const;

export default function PreviewHome() {
  const surveyed = plots.features.filter((f) => treesOf(f.properties.id).length > 0).length;
  const shown = report.plots.find((p) => p.id === SHOWN);
  const flow = [
    { name: "Register", n: 0, note: "Projects with an owner account", live: false },
    { name: "Measure", n: surveyed, note: "Plots surveyed with trees", live: true },
    { name: "Estimate", n: report.overall.plots, note: "Plots with a modelled bound", live: true },
    { name: "Verify", n: 0, note: "Reviews signed by an auditor", live: false },
    { name: "Issue", n: 0, note: "Credit units on the ledger", live: false },
    { name: "Sell", n: 0, note: "Units offered to buyers", live: false },
    { name: "Retire", n: 0, note: "Units retired with a certificate", live: false },
  ];

  return (
    <>
      <header className="pv-hero">
        <div className="pv-top">
          <span className="pv-logo">Carbon_IQ</span>
          <nav aria-label="Preview">
            <Link href="/preview/desk?role=auditor">Workspaces</Link>
            <Link href="/preview/twin">Plot twin</Link>
            <Link href="/map">Map</Link>
            <Link href="/assistant">Assistant</Link>
          </nav>
        </div>
        <div className="pv-hero-inner">
          <h1>Carbon credits for Bangladesh that a stranger can check.</h1>
          <p className="pv-lead">
            Every credit starts from a surveyed plot. We estimate it, say how sure we are, and only
            count the lower bound. Walk a plot in 3D, read how it was measured, then follow it to
            the ledger.
          </p>
          <div className="pv-actions">
            <Link className="pv-btn" href="/preview/twin">
              Walk a surveyed plot
            </Link>
            <Link className="pv-btn pv-btn--ghost" href="/preview/desk?role=auditor">
              Open the auditor workspace
            </Link>
          </div>
          <p className="pv-credit">
            Scene: a surveyed plot rebuilt in 3D. Tree sizes are measured, positions, crowns and
            ground are drawn.
          </p>
        </div>
      </header>

      {shown !== undefined && (
        <section className="pv-proof" aria-label="Example plot">
          <div className="pv-proof-inner">
            <div>
              <h2>
                Plot {SHOWN}, {shown.site}
              </h2>
              <p>
                The model puts the structure index of this plot at {whole(shown.point)}. A credit
                may use only the part we are confident about, so {whole(shown.point - shown.lower)}{" "}
                is held back.
              </p>
            </div>
            <Split
              estimate={shown.point}
              lower={shown.lower}
              label={`Plot ${SHOWN}: creditable part against withheld part`}
            />
          </div>
        </section>
      )}

      <section className="pv-band" aria-labelledby="life">
        <h2 id="life">From a plot to a retired credit</h2>
        <p className="pv-sub">
          Seven steps, each done by a different person. These are today&apos;s real counts. Nothing
          past Estimate exists yet, and the page says so instead of filling the gap.
        </p>
        <ol className="pv-pipe">
          {flow.map((s) => (
            <li key={s.name} data-live={s.live}>
              <span className={s.n === 0 ? "pv-n pv-zero" : "pv-n"}>{whole(s.n)}</span>
              <b>{s.name}</b>
              <small>{s.note}</small>
            </li>
          ))}
        </ol>
      </section>

      <section className="pv-band" aria-labelledby="roles">
        <h2 id="roles">One platform, six workspaces</h2>
        <p className="pv-sub">
          Each person signs in and sees only their own work. The workspaces below are previews with
          real figures where they exist.
        </p>
        <div className="pv-roles">
          {ROLES.map((r) =>
            r.key === "surveyor" ? (
              <div key={r.key} className="pv-role">
                <h3>{r.name}</h3>
                <p>{r.text}</p>
                <span className="pv-go">Mobile app, built later</span>
              </div>
            ) : (
              <Link key={r.key} className="pv-role" href={`/preview/desk?role=${r.key}`}>
                <h3>{r.name}</h3>
                <p>{r.text}</p>
                <span className="pv-go">Open preview</span>
              </Link>
            ),
          )}
        </div>
      </section>

      <section className="pv-band" aria-labelledby="limits">
        <h2 id="limits">What this does not claim</h2>
        <div className="pv-limits">
          <div>
            <h3>Not carbon yet</h3>
            <p>
              The figures are a structure index from tree diameter and height. Turning them into
              carbon needs a published method for each species, and none is loaded.
            </p>
          </div>
          <div>
            <h3>Positions are drawn</h3>
            <p>
              The survey gives species, diameter and height. Where each tree stands in the plot, and
              its branches and leaves, are drawn and marked as drawn.
            </p>
          </div>
          <div>
            <h3>No credits issued</h3>
            <p>
              The ledger is a sandbox. Buying and selling begins as records, and real payment only
              after the legal and registry rules are settled.
            </p>
          </div>
        </div>
      </section>

      <footer className="pv-foot">
        Survey data: {plots.source.title}, {plots.source.attribution} {plots.source.licence}. Sky
        and textures: Poly Haven, CC0.
      </footer>
    </>
  );
}
