"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  boxBySite,
  byAge,
  composition,
  heat,
  predictedVsObserved,
  profiles,
  ranges,
  reliability,
  residuals,
  siteProfile,
  waterfall,
} from "../lib/charts";
import { dashPlots, dataQuality, headline } from "../lib/dashboard-data";
import { percent, report } from "../lib/estimates";
import { plots } from "../lib/plots";
import { Chart } from "./Chart";

const MODEL_SOURCE = "estimates.json, from the model service run on the Figshare tree surveys";
const FIELD_SOURCE = "plots.json, from the Figshare tree surveys (Uddin and Lovelock, 2023)";

export function Dashboard() {
  const [site, setSite] = useState<string | null>(null);
  const visible = useMemo(
    () => (site === null ? dashPlots : dashPlots.filter((p) => p.site === site)),
    [site],
  );
  const figures = headline(site);
  const quality = dataQuality();

  const reliabilityChart = useMemo(() => reliability(site), [site]);
  const rangeChart = useMemo(() => ranges(site), [site]);
  const calibration = useMemo(() => predictedVsObserved(visible), [visible]);
  const error = useMemo(() => residuals(visible), [visible]);
  const age = useMemo(() => byAge(visible), [visible]);
  const heatmap = useMemo(() => heat(visible), [visible]);
  const box = useMemo(() => boxBySite(visible), [visible]);
  const spider = useMemo(() => siteProfile(site), [site]);
  const tiles = useMemo(() => composition(visible), [visible]);
  const lines = useMemo(() => profiles(visible), [visible]);
  const flow = useMemo(() => waterfall(visible), [visible]);

  return (
    <main className="wide dashboard">
      <p>
        <Link href="/">Carbon_IQ</Link> / Dashboard
      </p>
      <h1>Dashboard</h1>
      <p className="lede">
        An overview of the surveyed plots, the estimates and the ledger. Every figure is computed
        from the stored records shown under each chart.
      </p>

      <div className="filters">
        <label>
          Site{" "}
          <select
            value={site ?? ""}
            onChange={(event) => {
              setSite(event.target.value === "" ? null : event.target.value);
            }}
          >
            <option value="">All sites</option>
            {report.sites.map((s) => (
              <option key={s.site} value={s.site}>
                {s.site}
              </option>
            ))}
          </select>
        </label>
        <span className="muted">The filter applies to every chart on this page.</span>
      </div>

      <h2>Headline figures</h2>
      <dl className="tiles">
        <div>
          <dt>Plots modelled</dt>
          <dd>{figures.plots}</dd>
        </div>
        <div>
          <dt>Sites</dt>
          <dd>{figures.sites}</dd>
        </div>
        <div>
          <dt>Bound held (target {percent(report.level)})</dt>
          <dd>{percent(figures.coverage)}</dd>
        </div>
        <div>
          <dt>Median share withheld</dt>
          <dd>{percent(figures.medianHaircut)}</dd>
        </div>
        <div>
          <dt>Credit units issued</dt>
          <dd>0</dd>
        </div>
      </dl>

      <h2>Reliability</h2>
      <div className="panels">
        <Chart
          title="Reliability by site"
          description="Share of plots at or above the bound, against the target (red: below it), and the share withheld."
          source={MODEL_SOURCE}
          option={reliabilityChart.option}
          table={reliabilityChart.table}
          filename="reliability-by-site"
        />
        <Chart
          title="Estimate and lower bound by site"
          description="Each bar spans the median lower bound to the median estimate. A credit uses the bottom."
          source={MODEL_SOURCE}
          option={rangeChart.option}
          table={rangeChart.table}
          filename="estimate-and-lower-bound"
        />
      </div>

      <div className="panels">
        <Chart
          title="From estimate to creditable amount"
          description="The bound withholds part of the estimate. Only the green bar could back a credit. Totals are over the plots shown."
          source={MODEL_SOURCE}
          option={flow.option}
          table={flow.table}
          filename="estimate-to-creditable"
        />
        <Chart
          title="Site profile"
          description="Five measures per site on a 0 to 100 scale. A larger, rounder shape is a stronger evidence base."
          source={MODEL_SOURCE}
          option={spider.option}
          table={spider.table}
          filename="site-profile"
          height={360}
        />
      </div>

      <h2>Calibration</h2>
      <div className="panels">
        <Chart
          title="Predicted against measured"
          description="Each point is one plot, predicted by a model that never saw its site. The dashed line is a perfect match."
          source={MODEL_SOURCE}
          option={calibration.option}
          table={calibration.table}
          filename="predicted-vs-measured"
        />
        <Chart
          title="Prediction error"
          description="How many plots were predicted too low or too high, on the log scale."
          source={MODEL_SOURCE}
          option={error.option}
          table={error.table}
          filename="prediction-error"
        />
      </div>

      <h2>Field data</h2>
      <p className="note">
        The structure index describes tree size (sum of diameter squared times height). It is not a
        carbon amount.
      </p>
      <div className="panels">
        <Chart
          title="Structure index by stand age"
          description="One point per plot, split by tidal position."
          source={FIELD_SOURCE}
          option={age.option}
          table={age.table}
          filename="structure-by-age"
        />
        <Chart
          title="Median index by site and position"
          description="Darker cells hold larger trees. Empty cells have no plots."
          source={FIELD_SOURCE}
          option={heatmap.option}
          table={heatmap.table}
          filename="index-by-site-and-position"
        />
        <Chart
          title="Spread of the index within each site"
          description="Box: middle half of plots. Line inside: median. Dots: unusual plots."
          source={FIELD_SOURCE}
          option={box.option}
          table={box.table}
          filename="index-spread-by-site"
        />
      </div>

      <h2>Evidence base</h2>
      <div className="panels">
        <Chart
          title="Plots by site and position"
          description="Each block is a group of surveyed plots, with the plot count. Land is landward, Mid is middle, Sea is seaside. Larger blocks mean more evidence."
          source={FIELD_SOURCE}
          option={tiles.option}
          table={tiles.table}
          filename="plots-by-site-and-position"
        />
        <Chart
          title="Plot profiles"
          description="Each line is one plot, followed across age, measured value, prediction, lower bound and share withheld. Drag along an axis to select."
          source={MODEL_SOURCE}
          option={lines.option}
          table={lines.table}
          filename="plot-profiles"
          height={360}
        />
      </div>

      <h2>Ledger and consent</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Credit unit state</th>
            <th scope="col" className="num">
              Units
            </th>
          </tr>
        </thead>
        <tbody>
          {["Proposed", "Issued", "Retired", "Rejected"].map((state) => (
            <tr key={state}>
              <th scope="row">{state}</th>
              <td className="num">0</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        No ledger entries and no consent records exist yet, so there is nothing to chart here. See{" "}
        <Link href="/ledger">the ledger page</Link> for the rules and a simulation.
      </p>

      <h2>Data sources</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Records</th>
            <th scope="col" className="num">
              Subplots
            </th>
            <th scope="col" className="num">
              Missing age
            </th>
            <th scope="col" className="num">
              Missing position
            </th>
          </tr>
        </thead>
        <tbody>
          {quality.map((q) => (
            <tr key={q.label}>
              <th scope="row">{q.label}</th>
              <td className="num">{q.subplots}</td>
              <td className="num">{q.missingAge}</td>
              <td className="num">{q.missingPosition}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        {plots.source.title}. {plots.source.attribution} Licence {plots.source.licence}. Retrieved{" "}
        {plots.source.retrievedAt}. <a href={plots.source.url}>Dataset page</a>.{" "}
        {plots.source.excluded} subplots were set aside because their recorded position disagrees
        with the rest of their transect. Plots without an age (the reference site) are not modelled.
      </p>
    </main>
  );
}
