import { runScoreboard } from "@carbon-iq/simulator";
import type { Metadata } from "next";
import Link from "next/link";
import { SimulatorCharts } from "../../../components/SimulatorCharts";
import { simRecords } from "../../../lib/sim-records";
import { LAYERS } from "../../../lib/simulator-charts";

export const metadata: Metadata = { title: "Attack simulator | Carbon_IQ" };

const DEFAULT_SEED = 2026;
const pct = (part: number, whole: number): string =>
  whole === 0 ? "0%" : `${((part / whole) * 100).toFixed(1)}%`;

interface Props {
  readonly searchParams: Promise<{ seed?: string }>;
}

export default async function SimulatorPage({ searchParams }: Props) {
  const { seed: raw } = await searchParams;
  const parsed = raw === undefined ? Number.NaN : Number.parseInt(raw, 10);
  const seed = Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_SEED;
  const board = runScoreboard(simRecords, seed);

  const injected = board.rows.reduce((a, r) => a + r.injected, 0);
  const rejected = board.rows.reduce((a, r) => a + r.rejected, 0);
  const review = board.rows.reduce((a, r) => a + r.review, 0);
  const missed = board.rows.reduce((a, r) => a + r.missed, 0);
  const { control, parameters } = board;
  const ledgerLabel = LAYERS.find((l) => l.layer === "ledger")?.label ?? "Ledger rules";

  return (
    <main className="wide">
      <p>
        <Link href="/">Carbon_IQ</Link> / Attack simulator
      </p>
      <h1>Attack simulator</h1>
      <p className="lede">
        Dishonest submissions are generated from the real plot records and sent through the
        platform&apos;s checks. The scoreboard shows what was caught, what was only flagged for a
        person to look at, and what got through.
      </p>
      <p className="banner">
        Simulation. The attacks are generated here and nothing is stored. They are not part of any
        credit calculation. The misses are shown on purpose.
      </p>

      <form method="get" className="filters">
        <label>
          Random seed{" "}
          <input type="number" name="seed" min={0} defaultValue={seed} className="seed" />
        </label>
        <button type="submit">Run again</button>
        <span className="muted">The same seed always gives the same numbers.</span>
      </form>

      <dl className="tiles">
        <div>
          <dt>Attacks injected</dt>
          <dd>{injected.toLocaleString("en")}</dd>
        </div>
        <div>
          <dt>Caught (rejected)</dt>
          <dd>{pct(rejected, injected)}</dd>
        </div>
        <div>
          <dt>Flagged for review</dt>
          <dd>{pct(review, injected)}</dd>
        </div>
        <div>
          <dt>Missed</dt>
          <dd>{pct(missed, injected)}</dd>
        </div>
      </dl>

      <h2>Scoreboard</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Attack</th>
            <th scope="col" className="num">
              Injected
            </th>
            <th scope="col" className="num">
              Caught
            </th>
            <th scope="col" className="num">
              Flagged
            </th>
            <th scope="col" className="num">
              Missed
            </th>
            <th scope="col" className="num">
              Missed share
            </th>
          </tr>
        </thead>
        <tbody>
          {board.rows.map((r) => (
            <tr key={r.type}>
              <th scope="row">{r.label}</th>
              <td className="num">{r.injected}</td>
              <td className="num">{r.rejected}</td>
              <td className="num">{r.review}</td>
              <td className="num">{r.missed}</td>
              <td className="num">{pct(r.missed, r.injected)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        False alarms on genuine data: of {control.records} real records sent through the same
        checks, {control.rejected} were rejected and {control.review} were flagged for review. Of{" "}
        {control.batches} honest batches, {control.batchReview} were flagged.
      </p>

      <h2>Charts</h2>
      <SimulatorCharts board={board} />

      <h2>Double claims against the credit rules</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Attempt ({ledgerLabel.toLowerCase()})</th>
            <th scope="col" className="num">
              Tried
            </th>
            <th scope="col" className="num">
              Refused
            </th>
          </tr>
        </thead>
        <tbody>
          {board.ledger.map((v) => (
            <tr key={v.variant}>
              <th scope="row">{v.variant}</th>
              <td className="num">{v.injected}</td>
              <td className="num">{v.caught}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        These run against the real credit rules on invented units. The first version of the rules
        accepted a second unit for a plot that already had one. This simulator found that, and the
        rule was added afterwards.
      </p>

      <h2>Parameters</h2>
      <ul>
        <li>
          Seed {board.seed}. Records: {simRecords.length} real plots from the field survey.
        </li>
        <li>
          Value tampering: values multiplied by {parameters.tamperFactors.join(", ")}. Coordinate
          shift: {parameters.shiftKm.join(", ")} km in a random direction. Backdating:{" "}
          {parameters.backdateDays[0]} to {parameters.backdateDays[1]} days earlier.
        </li>
        <li>
          Model layer: a record is flagged when its value is further from the model&apos;s
          prediction than 99% of prediction errors at the other sites. Spatial layer: a plot is
          flagged when it lies farther from every plot at its claimed site than any genuine plot
          does, plus a quarter.
        </li>
        <li>
          Selective reporting: for each site, the higher half of a random 60% of its plots, ten
          times over.
        </li>
      </ul>

      <h2>What this does not show</h2>
      <ul>
        <li>It tests attacks we thought of. It says nothing about attacks we did not.</li>
        <li>
          Value changes of up to about half the value are mostly invisible to the data checks,
          because the model&apos;s own error is that large. Only a field re-measurement catches
          them. A random re-measurement audit is planned but is not simulated, since it needs people
          in the field.
        </li>
        <li>
          Near duplicates are only flagged, not rejected. Two genuine subplots in the survey sit
          less than a metre apart and are flagged in the control run above.
        </li>
        <li>Physical sensor tampering is out of scope, since the platform has no devices.</li>
      </ul>
    </main>
  );
}
