import type { Metadata } from "next";
import Link from "next/link";
import { percent, plotsOf, report, whole } from "../../../lib/estimates";

export const metadata: Metadata = { title: "Estimates | Carbon_IQ" };

export default function EstimatesPage() {
  const { overall, level } = report;
  return (
    <main className="wide">
      <p>
        <Link href="/">Carbon_IQ</Link> / Estimates
      </p>
      <h1>Estimates and reliability</h1>
      <p className="lede">
        For every surveyed plot, the model gives an estimate and a lower bound. A credit would rest
        on the lower bound only. Both are computed with the plot&apos;s own site left out, so the
        figures show how the method behaves at a site it has never seen.
      </p>

      <dl className="tiles">
        <div>
          <dt>Plots modelled</dt>
          <dd>{overall.plots}</dd>
        </div>
        <div>
          <dt>Sites</dt>
          <dd>{overall.sites}</dd>
        </div>
        <div>
          <dt>Bound held (target {percent(level)})</dt>
          <dd>{percent(overall.coverage)}</dd>
        </div>
        <div>
          <dt>Median share withheld</dt>
          <dd>{percent(overall.medianHaircut)}</dd>
        </div>
      </dl>

      <p className="note">
        What is estimated: {report.target} {report.model} Converting to carbon needs species
        equations that are not in this dataset, so no credit amount is shown.
      </p>

      <h2>Reliability by site</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Site</th>
            <th scope="col" className="num">
              Plots
            </th>
            <th scope="col">Bound held (marker at {percent(level)})</th>
            <th scope="col" className="num">
              Median share withheld
            </th>
          </tr>
        </thead>
        <tbody>
          {report.sites.map((s) => (
            <tr key={s.site}>
              <th scope="row">{s.site}</th>
              <td className="num">{s.plots}</td>
              <td>
                <div
                  className={s.coverage < level ? "bar short" : "bar"}
                  role="img"
                  aria-label={`${percent(s.coverage)} of plots at or above the bound`}
                >
                  <span style={{ width: `${String(s.coverage * 100)}%` }} />
                  <i style={{ left: `${String(level * 100)}%` }} />
                </div>
                {percent(s.coverage)}
              </td>
              <td className="num">{percent(s.medianHaircut)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        The {percent(level)} target is met across all plots together, not at every site. A site
        marked in red is one where the bound was too high for more than {percent(1 - level)} of its
        plots, so the method over-credited there. Sites with few plots vary more by chance.
      </p>

      <h2>Plots by site</h2>
      {report.sites.map((s) => (
        <details key={s.site}>
          <summary>
            {s.site} <span className="muted">({s.plots} plots)</span>
          </summary>
          <table>
            <thead>
              <tr>
                <th scope="col">Plot</th>
                <th scope="col" className="num">
                  Estimate
                </th>
                <th scope="col" className="num">
                  Lower bound
                </th>
                <th scope="col" className="num">
                  Withheld
                </th>
              </tr>
            </thead>
            <tbody>
              {plotsOf(s.site).map((p) => (
                <tr key={p.id}>
                  <th scope="row">{p.id}</th>
                  <td className="num">{whole(p.point)}</td>
                  <td className="num">{whole(p.lower)}</td>
                  <td className="num">{percent(p.haircut)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
    </main>
  );
}
