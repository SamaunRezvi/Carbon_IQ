import Link from "next/link";
import { Chip, Shell, Split } from "../../../components/preview/parts";
import { PlotTwin } from "../../../components/PlotTwin";
import { percent, report, whole } from "../../../lib/estimates";
import { plots } from "../../../lib/plots";
import { saplingsOf, treesOf } from "../../../lib/trees";

const CONTEXT_LIMIT = 90;

const MODES = [
  { name: "Drone", on: true },
  { name: "Field walk", on: true },
  { name: "Inspect", on: false },
  { name: "Carbon", on: false },
  { name: "Underground", on: false },
  { name: "Time", on: false },
  { name: "Evidence", on: false },
] as const;

interface Props {
  readonly searchParams: Promise<{ plot?: string }>;
}

export default async function PreviewTwin({ searchParams }: Props) {
  const { plot: asked } = await searchParams;
  const all = plots.features.map((f) => f.properties).filter((p) => treesOf(p.id).length > 0);
  const chosen = all.find((p) => p.id === asked) ?? all.find((p) => p.id === "WT5P1SP1") ?? all[0];
  if (chosen === undefined) return null;

  const trees = treesOf(chosen.id);
  const saplings = saplingsOf(chosen.id);
  const context = all
    .filter((p) => p.site === chosen.site && p.id !== chosen.id)
    .flatMap((p) => treesOf(p.id))
    .slice(0, CONTEXT_LIMIT);
  const estimate = report.plots.find((p) => p.id === chosen.id);
  const sites = [...new Set(all.map((p) => p.site))].sort();
  const species = new Map<string, number>();
  for (const t of [...trees, ...saplings])
    species.set(t.species, (species.get(t.species) ?? 0) + 1);

  return (
    <Shell
      title="Plot twin"
      kicker="Verifier or auditor"
      nav={[
        { label: "Plot twin", href: "/preview/twin", current: true },
        { label: "Review queue", href: "/preview/desk?role=auditor" },
        { label: "Map", href: "/map" },
        { label: "Assistant", href: "/assistant" },
      ]}
    >
      <form method="get" className="pv-who">
        <label>
          Plot{" "}
          <select name="plot" defaultValue={chosen.id}>
            {sites.map((site) => (
              <optgroup key={site} label={site}>
                {all
                  .filter((p) => p.site === site)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <button type="submit">Show</button>
        <span className="pv-modes" aria-label="Viewing modes">
          {MODES.map((m) => (
            <span key={m.name} data-on={m.on} title={m.on ? undefined : "Planned"}>
              {m.name}
              {m.on ? "" : " (planned)"}
            </span>
          ))}
        </span>
      </form>

      <div className="pv-twin-grid">
        <PlotTwin
          plotId={chosen.id}
          trees={trees}
          saplings={saplings}
          context={context}
          position={chosen.position}
        />

        <div style={{ display: "grid", gap: "1.25rem" }}>
          <section className="pv-card" aria-labelledby="ev">
            <h2 id="ev">Plot evidence</h2>
            <dl className="pv-facts">
              <dt>Plot</dt>
              <dd className="pv-id">{chosen.id}</dd>
              <dt>Site</dt>
              <dd>{chosen.site}</dd>
              <dt>Stand age</dt>
              <dd>
                {chosen.ageYears === null ? "not recorded" : `${String(chosen.ageYears)} years`}
              </dd>
              <dt>Tidal position</dt>
              <dd>{chosen.position ?? "not recorded"}</dd>
              <dt>Surveyed</dt>
              <dd>{chosen.surveyedAt ?? "not recorded"}</dd>
              <dt>Trees and saplings</dt>
              <dd>
                {trees.length} and {saplings.length} <Chip basis="Measured" />
              </dd>
              <dt>Structure index</dt>
              <dd>
                {whole(chosen.structureIndex)} <Chip basis="Measured" />
              </dd>
            </dl>
          </section>

          <section className="pv-card" aria-labelledby="cr">
            <h2 id="cr">Estimate and credit</h2>
            {estimate === undefined ? (
              <p>This plot has no stand age or tidal position, so it was not modelled.</p>
            ) : (
              <>
                <Split
                  estimate={estimate.point}
                  lower={estimate.lower}
                  label="Creditable part against withheld part"
                />
                <p style={{ marginTop: "0.6rem" }}>
                  <Chip basis="Estimated" /> Estimate {whole(estimate.point)}, withheld{" "}
                  {percent(estimate.haircut)}. These are structure index units, not tonnes of
                  carbon.
                </p>
              </>
            )}
          </section>

          <section className="pv-card" aria-labelledby="sp">
            <h2 id="sp">Species inventory</h2>
            <table className="pv-table">
              <tbody>
                {[...species].map(([name, n]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td className="pv-num">{n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="pv-card" aria-labelledby="src">
            <h2 id="src">Source and provenance</h2>
            <p>
              {plots.source.title}, {plots.source.attribution} {plots.source.licence}. Tree
              positions, crowns, leaves, ground and water are <Chip basis="Drawn" /> and not part of
              the survey.{" "}
              <Link href={`/twin?plot=${chosen.id}`}>Full notes on the current twin</Link>
            </p>
          </section>
        </div>
      </div>
    </Shell>
  );
}
