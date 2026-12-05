import type { Metadata } from "next";
import Link from "next/link";
import { PlotTwin } from "../../../components/PlotTwin";
import { report } from "../../../lib/estimates";
import { plots } from "../../../lib/plots";
import { saplingsOf, treesOf } from "../../../lib/trees";
import { formOf } from "../../../lib/twin/species";

export const metadata: Metadata = { title: "Plot twin | Carbon_IQ" };

const whole = (v: number): string => Math.round(v).toLocaleString("en");
const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;
const CONTEXT_LIMIT = 90;

interface Props {
  readonly searchParams: Promise<{ plot?: string }>;
}

export default async function TwinPage({ searchParams }: Props) {
  const { plot: asked } = await searchParams;
  const all = plots.features.map((f) => f.properties).filter((p) => treesOf(p.id).length > 0);
  const chosen = all.find((p) => p.id === asked) ?? all[0];
  if (chosen === undefined) return <main>No plots with measured trees.</main>;

  const trees = treesOf(chosen.id);
  const saplings = saplingsOf(chosen.id);
  // Measured trees of the site's other plots, nearest ids first, capped to keep the view fast.
  const context = all
    .filter((p) => p.site === chosen.site && p.id !== chosen.id)
    .flatMap((p) => treesOf(p.id))
    .slice(0, CONTEXT_LIMIT);
  const estimate = report.plots.find((p) => p.id === chosen.id);
  const species = [...new Set([...trees, ...saplings].map((t) => t.species))].sort();
  const colours = Object.fromEntries(species.map((s) => [s, formOf(s).leaf]));
  const sites = [...new Set(all.map((p) => p.site))].sort();
  const keptShare =
    estimate === undefined || estimate.point === 0 ? 0 : estimate.lower / estimate.point;

  return (
    <main className="wide">
      <p>
        <Link href="/">Carbon_IQ</Link> / Plot twin
      </p>
      <h1>Plot twin</h1>
      <p className="lede">
        A surveyed plot rebuilt in 3D from its field measurements: each tree has the diameter and
        height that were recorded for it. Next to it, the estimate for the plot and how much of it a
        credit could use.
      </p>

      <form method="get" className="filters">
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
        <span className="muted">Drag to turn, scroll to zoom, arrow keys to move.</span>
      </form>

      <div className="twin-layout">
        <PlotTwin
          plotId={chosen.id}
          trees={trees}
          saplings={saplings}
          context={context}
          position={chosen.position}
        />

        <aside>
          <h2>{chosen.id}</h2>
          <dl className="facts">
            <dt>Site</dt>
            <dd>{chosen.site}</dd>
            <dt>Stand</dt>
            <dd>{chosen.stand}</dd>
            <dt>Tidal position</dt>
            <dd>{chosen.position ?? "not recorded"}</dd>
            <dt>Stand age</dt>
            <dd>
              {chosen.ageYears === null ? "not recorded" : `${String(chosen.ageYears)} years`}
            </dd>
            <dt>Surveyed</dt>
            <dd>{chosen.surveyedAt ?? "not recorded"}</dd>
            <dt>Trees measured</dt>
            <dd>{trees.length}</dd>
            <dt>Saplings measured</dt>
            <dd>{saplings.length}</dd>
            <dt>Structure index</dt>
            <dd>{whole(chosen.structureIndex)} cm2 m</dd>
          </dl>

          {estimate !== undefined ? (
            <>
              <h3>Estimate and credit</h3>
              <svg viewBox="0 0 300 60" role="img" aria-label="Creditable part of the estimate">
                <rect x="0" y="4" width="300" height="24" fill="#0072b2" />
                <rect x="0" y="34" width={300 * keptShare} height="24" fill="#1f5c46" />
                <rect
                  x={300 * keptShare}
                  y="34"
                  width={300 * (1 - keptShare)}
                  height="24"
                  fill="#e69f00"
                />
              </svg>
              <dl className="facts">
                <dt>Estimate</dt>
                <dd>{whole(estimate.point)}</dd>
                <dt>Lower bound (creditable)</dt>
                <dd>{whole(estimate.lower)}</dd>
                <dt>Share withheld</dt>
                <dd>{pct(estimate.haircut)}</dd>
              </dl>
            </>
          ) : (
            <p className="muted">
              This plot was not modelled (no stand age or tidal position), so it has no estimate.
            </p>
          )}

          <h3>Species</h3>
          <ul className="legend">
            {species.map((s) => (
              <li key={s}>
                <span className="dot" style={{ background: colours[s] }} />
                {s} ({trees.filter((t) => t.species === s).length} trees,{" "}
                {saplings.filter((t) => t.species === s).length} saplings)
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <p className="note">
        Measured, from the survey: the species, stem diameter and height of every tree and every
        sapling, and where the plot is on the map. Drawn, not measured: where each tree stands
        inside the plot, the branches, crowns and leaves (a typical form for the species), the
        breathing roots around the stems, the mud surface with its leaf litter and crab burrows, the
        stain on the lower stems, and the water, which is set by tidal position as an illustration
        because the survey did not record the tide. The trees outside the rope were measured in
        other plots of the same site and are placed here only for context, with a strip left clear
        around the plot so it can be seen. The red and white pole is 2 m with bands every 0.5 m. The
        yellow paint band at 1.3 m on each tree of this plot and the orange tape on stakes are drawn
        survey marks: they show where a stem diameter is measured and where the plot ends. Beyond
        them, a band of forest is drawn to show the stand going on, with heights taken from this
        site's measured trees. The ferns, the grass on the creek banks and the fallen branches are
        drawn too, from scanned models. The sky, mud, bark and leaves are photographs (the leaves
        are of another tree, used for their shape), so they show what such things look like, not
        this plot.
      </p>

      <details>
        <summary>
          View data ({trees.length} trees, {saplings.length} saplings)
        </summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Plant</th>
              <th scope="col">Species</th>
              <th scope="col" className="num">
                Diameter (cm)
              </th>
              <th scope="col" className="num">
                Height (m)
              </th>
            </tr>
          </thead>
          <tbody>
            {[
              ...trees.map((t, i) => ({ ...t, name: `Tree ${String(i + 1)}` })),
              ...saplings.map((t, i) => ({ ...t, name: `Sapling ${String(i + 1)}` })),
            ].map((t) => (
              <tr key={t.name}>
                <td>{t.name}</td>
                <td>{t.species}</td>
                <td className="num">{t.dbh}</td>
                <td className="num">{t.height}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="muted">
        Source: {plots.source.title}, {plots.source.attribution} {plots.source.licence}. Sky and
        textures: Poly Haven, CC0 (<a href="/twin/CREDITS.txt">list of files</a>).
      </p>
    </main>
  );
}
