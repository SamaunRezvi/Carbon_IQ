import { runScoreboard } from "@carbon-iq/simulator";
import type { Metadata } from "next";
import Link from "next/link";
import { Bug, FlaskConical, ShieldAlert, ShieldCheck, Siren } from "lucide-react";
import { BasisBadge, StatsCard } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SimulatorCharts } from "@/components/SimulatorCharts";
import { simRecords } from "@/lib/sim-records";
import { LAYERS } from "@/lib/simulator-charts";

export const metadata: Metadata = { title: "Attack simulator" };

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
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Attack Simulator</h1>
          <BasisBadge basis="Simulated" />
        </div>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Dishonest submissions are generated from the real plot records and sent through the
          platform&apos;s checks. The scoreboard shows what was caught, what was only flagged for a
          person to look at, and what got through.
        </p>
      </div>

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Simulation. The attacks are generated here and nothing is stored. They are not part of any
          credit calculation. The misses are shown on purpose. Emissions from kilns, paddies and
          boilers are on the{" "}
          <Link href="/emissions" className="text-primary underline">
            emission simulator
          </Link>
          .
        </p>
      </div>

      <form method="get" className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm" htmlFor="seed">
          Random seed
        </label>
        <Input id="seed" type="number" name="seed" min={0} defaultValue={seed} className="w-32" />
        <Button type="submit">Run again</Button>
        <span className="text-sm text-muted-foreground">
          The same seed always gives the same numbers.
        </span>
      </form>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard label="Attacks injected" value={injected.toLocaleString("en")} icon={Bug} />
        <StatsCard label="Caught (rejected)" value={pct(rejected, injected)} icon={ShieldCheck} />
        <StatsCard label="Flagged for review" value={pct(review, injected)} icon={Siren} />
        <StatsCard label="Missed" value={pct(missed, injected)} icon={ShieldAlert} />
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Scoreboard</h2>
        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Attack</TableHead>
                <TableHead className="text-right">Injected</TableHead>
                <TableHead className="text-right">Caught</TableHead>
                <TableHead className="text-right">Flagged</TableHead>
                <TableHead className="text-right">Missed</TableHead>
                <TableHead className="text-right">Missed share</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {board.rows.map((r) => (
                <TableRow key={r.type}>
                  <TableCell className="font-medium whitespace-normal">{r.label}</TableCell>
                  <TableCell className="text-right">{r.injected}</TableCell>
                  <TableCell className="text-right">{r.rejected}</TableCell>
                  <TableCell className="text-right">{r.review}</TableCell>
                  <TableCell className="text-right">{r.missed}</TableCell>
                  <TableCell className="text-right">{pct(r.missed, r.injected)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <p className="text-sm text-muted-foreground">
          False alarms on genuine data: of {control.records} real records sent through the same
          checks, {control.rejected} were rejected and {control.review} were flagged for review. Of{" "}
          {control.batches} honest batches, {control.batchReview} were flagged.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Charts</h2>
        <SimulatorCharts board={board} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Double Claims Against the Credit Rules</h2>
        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Attempt ({ledgerLabel.toLowerCase()})</TableHead>
                <TableHead className="text-right">Tried</TableHead>
                <TableHead className="text-right">Refused</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {board.ledger.map((v) => (
                <TableRow key={v.variant}>
                  <TableCell className="font-medium whitespace-normal">{v.variant}</TableCell>
                  <TableCell className="text-right">{v.injected}</TableCell>
                  <TableCell className="text-right">{v.caught}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <p className="text-sm text-muted-foreground">
          These run against the real credit rules on invented units. The first version of the rules
          accepted a second unit for a plot that already had one. This simulator found that, and the
          rule was added afterwards.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-3 p-6">
          <h2 className="text-lg font-semibold">Parameters</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              Seed {board.seed}. Records: {simRecords.length} real plots from the field survey.
            </li>
            <li>
              Value tampering: values multiplied by {parameters.tamperFactors.join(", ")}.
              Coordinate shift: {parameters.shiftKm.join(", ")} km in a random direction.
              Backdating: {parameters.backdateDays[0]} to {parameters.backdateDays[1]} days earlier.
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
        </Card>
        <Card className="gap-3 p-6">
          <h2 className="text-lg font-semibold">What This Does Not Show</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>It tests attacks we thought of. It says nothing about attacks we did not.</li>
            <li>
              Value changes of up to about half the value are mostly invisible to the data checks,
              because the model&apos;s own error is that large. Only a field re-measurement catches
              them. A random re-measurement audit is planned but is not simulated, since it needs
              people in the field.
            </li>
            <li>
              Near duplicates are only flagged, not rejected. Two genuine subplots in the survey sit
              less than a metre apart and are flagged in the control run above.
            </li>
            <li>Physical sensor tampering is out of scope, since the platform has no devices.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
