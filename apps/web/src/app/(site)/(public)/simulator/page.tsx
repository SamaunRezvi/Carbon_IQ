import { runScoreboard } from "@carbon-iq/simulator";
import { requireSignIn } from "@/lib/server/identity";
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
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";
import { simRecords } from "@/lib/sim-records";

export const metadata: Metadata = { title: "Attack simulator" };

const DEFAULT_SEED = 2026;
const pct = (part: number, whole: number): string =>
  whole === 0 ? "0%" : `${((part / whole) * 100).toFixed(1)}%`;

interface Props {
  readonly searchParams: Promise<{ seed?: string }>;
}

export default async function SimulatorPage({ searchParams }: Props) {
  await requireSignIn("/simulator");
  const tr = tx(await requestLocale());
  const { seed: raw } = await searchParams;
  const parsed = raw === undefined ? Number.NaN : Number.parseInt(raw, 10);
  const seed = Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_SEED;
  const board = runScoreboard(simRecords, seed);

  const injected = board.rows.reduce((a, r) => a + r.injected, 0);
  const rejected = board.rows.reduce((a, r) => a + r.rejected, 0);
  const review = board.rows.reduce((a, r) => a + r.review, 0);
  const missed = board.rows.reduce((a, r) => a + r.missed, 0);
  const { control, parameters } = board;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{tr("Attack Simulator")}</h1>
          <BasisBadge basis="Simulated" />
        </div>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "Dishonest submissions are generated from the real plot records and sent through the platform's checks. The scoreboard shows what was caught, what was only flagged for a person to look at, and what got through.",
          )}
        </p>
      </div>

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {tr(
            "Simulation. The attacks are generated here and nothing is stored. They are not part of any credit calculation. The misses are shown on purpose. Emissions from kilns, paddies and boilers are on the",
          )}{" "}
          <Link href="/emissions" className="text-primary underline">
            {tr("emission simulator")}
          </Link>
          .
        </p>
      </div>

      <form method="get" className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm" htmlFor="seed">
          {tr("Random seed")}
        </label>
        <Input id="seed" type="number" name="seed" min={0} defaultValue={seed} className="w-32" />
        <Button type="submit">{tr("Run again")}</Button>
        <span className="text-sm text-muted-foreground">
          {tr("The same seed always gives the same numbers.")}
        </span>
      </form>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard
          label={tr("Attacks injected")}
          value={injected.toLocaleString("en")}
          icon={Bug}
        />
        <StatsCard
          label={tr("Caught (rejected)")}
          value={pct(rejected, injected)}
          icon={ShieldCheck}
        />
        <StatsCard label={tr("Flagged for review")} value={pct(review, injected)} icon={Siren} />
        <StatsCard label={tr("Missed")} value={pct(missed, injected)} icon={ShieldAlert} />
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{tr("Scoreboard")}</h2>
        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Attack")}</TableHead>
                <TableHead className="text-right">{tr("Injected")}</TableHead>
                <TableHead className="text-right">{tr("Caught")}</TableHead>
                <TableHead className="text-right">{tr("Flagged")}</TableHead>
                <TableHead className="text-right">{tr("Missed")}</TableHead>
                <TableHead className="text-right">{tr("Missed share")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {board.rows.map((r) => (
                <TableRow key={r.type}>
                  <TableCell className="font-medium whitespace-normal">{tr(r.label)}</TableCell>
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
          {tr(
            "False alarms on genuine data: of {records} real records sent through the same checks, {rejected} were rejected and {review} were flagged for review. Of {batches} honest batches, {flagged} were flagged.",
            {
              records: control.records,
              rejected: control.rejected,
              review: control.review,
              batches: control.batches,
              flagged: control.batchReview,
            },
          )}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{tr("Charts")}</h2>
        <SimulatorCharts board={board} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{tr("Double Claims Against the Credit Rules")}</h2>
        <Card className="p-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Attempt (ledger rules)")}</TableHead>
                <TableHead className="text-right">{tr("Tried")}</TableHead>
                <TableHead className="text-right">{tr("Refused")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {board.ledger.map((v) => (
                <TableRow key={v.variant}>
                  <TableCell className="font-medium whitespace-normal">{tr(v.variant)}</TableCell>
                  <TableCell className="text-right">{v.injected}</TableCell>
                  <TableCell className="text-right">{v.caught}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <p className="text-sm text-muted-foreground">
          {tr(
            "These run against the real credit rules on invented units. The first version of the rules accepted a second unit for a plot that already had one. This simulator found that, and the rule was added afterwards.",
          )}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-3 p-6">
          <h2 className="text-lg font-semibold">{tr("Parameters")}</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              {tr("Seed {seed}. Records: {count} real plots from the field survey.", {
                seed: board.seed,
                count: simRecords.length,
              })}
            </li>
            <li>
              {tr(
                "Value tampering: values multiplied by {factors}. Coordinate shift: {shifts} km in a random direction. Backdating: {from} to {to} days earlier.",
                {
                  factors: parameters.tamperFactors.join(", "),
                  shifts: parameters.shiftKm.join(", "),
                  from: parameters.backdateDays[0],
                  to: parameters.backdateDays[1],
                },
              )}
            </li>
            <li>
              {tr(
                "Model layer: a record is flagged when its value is further from the model's prediction than 99% of prediction errors at the other sites. Learned layer: an isolation forest, trained only on records from the other sites, flags a record that is easy to isolate from honest ones by its distance from the model's estimate, from its two nearest subplots and from its site. Spatial layer: a plot is flagged when it lies farther from every plot at its claimed site than any genuine plot does, plus a quarter.",
              )}
            </li>
            <li>
              {tr(
                "Selective reporting: for each site, the higher half of a random 60% of its plots, ten times over.",
              )}
            </li>
          </ul>
        </Card>
        <Card className="gap-3 p-6">
          <h2 className="text-lg font-semibold">{tr("What This Does Not Show")}</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              {tr("It tests attacks we thought of. It says nothing about attacks we did not.")}
            </li>
            <li>
              {tr(
                "Value changes of up to about half the value are mostly invisible to the data checks, because the model's own error is that large. Only a field re-measurement catches them. A random re-measurement audit is planned but is not simulated, since it needs people in the field.",
              )}
            </li>
            <li>
              {tr(
                "Near duplicates are only flagged, not rejected. Two genuine subplots in the survey sit less than a metre apart and are flagged in the control run above.",
              )}
            </li>
            <li>
              {tr("Physical sensor tampering is out of scope, since the platform has no devices.")}
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
