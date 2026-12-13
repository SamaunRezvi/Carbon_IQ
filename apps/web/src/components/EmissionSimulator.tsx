"use client";

import {
  AMENDMENT_LABEL,
  DOMAIN_LABEL,
  DRAWS,
  EXAMPLE,
  FUEL_LABEL,
  KILN_BRICKS,
  KILN_BRICKS_WHERE,
  KILN_LABEL,
  PRE_SEASON_LABEL,
  RICE_DAYS,
  SEED,
  SOURCES,
  WATER_LABEL,
  simulate,
  type Amendment,
  type Domain,
  type Factor,
  type Fuel,
  type Kiln,
  type PreSeason,
  type Result,
  type Scenario,
  type SourceResult,
  type WaterRegime,
} from "@carbon-iq/simulator/emissions";
import { Factory, Leaf, Scale, Sprout } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { BasisBadge, StatsCard } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { between, emissionRanges, rowKey, SOURCE_LABEL, tonnes } from "@/lib/emission-charts";
import { Chart, type Picked } from "./Chart";
import { KilnScene } from "./emissions/KilnScene";
import { BoilerScene } from "./emissions/BoilerScene";
import { PaddyScene } from "./emissions/PaddyScene";

const SELECT = "h-9 w-full rounded-lg border bg-background px-2 text-sm";

const options = <K extends string>(labels: Record<K, string>) =>
  (Object.entries(labels) as [K, string][]).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));

/** Number fields are kept as typed, so a half-typed value does not jump about. */
interface Form {
  kiln: Kiln;
  bricks: string;
  hectares: string;
  days: string;
  water: WaterRegime;
  preSeason: PreSeason;
  amendment: Amendment | "none";
  amendmentTonnes: string;
  fuel: Fuel;
  gigajoules: string;
  mangroveHectares: string;
  domain: Domain;
  planted: boolean;
}

const START: Form = {
  kiln: EXAMPLE.kiln.type,
  bricks: String(EXAMPLE.kiln.bricks),
  hectares: String(EXAMPLE.paddy.hectares),
  days: String(EXAMPLE.paddy.days),
  water: EXAMPLE.paddy.water,
  preSeason: EXAMPLE.paddy.preSeason,
  amendment: "none",
  amendmentTonnes: "0",
  fuel: EXAMPLE.boiler.fuel,
  gigajoules: String(EXAMPLE.boiler.gigajoules),
  mangroveHectares: String(EXAMPLE.mangrove.hectares),
  domain: EXAMPLE.mangrove.domain,
  planted: EXAMPLE.mangrove.planted,
};

function scenarioOf(f: Form): Scenario {
  const n = (s: string): number => (s.trim() === "" ? Number.NaN : Number(s));
  return {
    kiln: { type: f.kiln, bricks: n(f.bricks) },
    paddy: {
      hectares: n(f.hectares),
      days: n(f.days),
      water: f.water,
      preSeason: f.preSeason,
      amendments:
        f.amendment === "none" ? [] : [{ kind: f.amendment, tonnesPerHa: n(f.amendmentTonnes) }],
    },
    boiler: { fuel: f.fuel, gigajoules: n(f.gigajoules) },
    mangrove: { hectares: n(f.mangroveHectares), domain: f.domain, planted: f.planted },
  };
}

function run(f: Form): { result: Result } | { error: string } {
  try {
    return { result: simulate(scenarioOf(f)) };
  } catch (error) {
    return { error: error instanceof RangeError ? error.message : "The inputs could not be used." };
  }
}

const METHOD: Record<SourceResult["key"], string> = {
  kiln: "Coal burned = bricks / 100,000 x coal per 100,000 bricks. Energy = coal x net calorific value. Each gas = energy x its factor, then CO2e with the 100-year warming potentials.",
  paddy:
    "Methane per day = South Asia baseline x water regime factor x pre-season factor x (1 + organic amendment x its factor) ^ 0.59. Methane = that x days x hectares (2019 Refinement, Equations 5.1 to 5.3, Tier 1).",
  boiler:
    "Each gas = fuel energy x its factor for manufacturing industries, then CO2e. The same energy is burned whichever fuel is chosen: boiler efficiency is not modelled.",
  mangrove:
    "Carbon = hectares x above-ground growth x (1 + root to shoot ratio) x carbon fraction, plus soil carbon where the stand is planted. CO2 = carbon x 44/12. Gains only: harvest, die-back and storms are not taken away.",
};

function spreadText(f: Factor): string {
  const s = f.spread;
  const n = (v: number): string => v.toLocaleString("en");
  if (s.kind === "none") return "None published, held fixed";
  if (s.kind === "ci95") return `${n(s.lower)} to ${n(s.upper)} (95% interval)`;
  return `${n(s.lower)} to ${n(s.upper)} (across sources)`;
}

function Field({
  id,
  label,
  children,
}: {
  readonly id: string;
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function MethodCard({ source }: { readonly source: SourceResult }) {
  const gases = (["CO2", "CH4", "N2O"] as const).filter((g) => source.gases[g] > 0);
  return (
    <Card id={`method-${source.key}`} className="scroll-mt-24 gap-4 p-6">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="text-base">{SOURCE_LABEL[source.key]}</strong>
        <BasisBadge basis="Simulated" />
      </div>
      <p className="text-sm text-muted-foreground">{METHOD[source.key]}</p>
      <p className="text-sm">
        {tonnes(source.co2e.point)} t CO2e a year at the published values, 95% interval{" "}
        {between(source.co2e)}.{" "}
        {gases
          .map(
            (g) =>
              `${g} ${source.gases[g].toLocaleString("en", { maximumSignificantDigits: 4 })} t`,
          )
          .join(", ")}
        .
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Factor</TableHead>
            <TableHead className="text-right">Value</TableHead>
            <TableHead>Range</TableHead>
            <TableHead>Source</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {source.factors.map(({ key, factor }) => (
            <TableRow key={key}>
              <TableCell className="whitespace-normal">
                {factor.label}
                <span className="block text-xs text-muted-foreground">
                  {factor.isDefault ? "International default" : "Bangladesh figure"}
                </span>
              </TableCell>
              <TableCell className="text-right whitespace-nowrap">
                {factor.value.toLocaleString("en")}{" "}
                <span className="block text-xs text-muted-foreground">{factor.unit}</span>
              </TableCell>
              <TableCell className="whitespace-normal">{spreadText(factor)}</TableCell>
              <TableCell className="whitespace-normal">
                <a
                  href={SOURCES[factor.source].url}
                  className="text-primary underline"
                  rel="noreferrer"
                  target="_blank"
                >
                  {SOURCES[factor.source].title}
                </a>
                <span className="block text-xs text-muted-foreground">{factor.where}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

export function EmissionSimulator() {
  const [form, setForm] = useState<Form>(START);
  const set = <K extends keyof Form>(key: K, value: Form[K]): void => {
    setForm((f) => ({ ...f, [key]: value }));
  };
  const outcome = useMemo(() => run(form), [form]);
  const start = useMemo(() => simulate(EXAMPLE), []);
  const result = "result" in outcome ? outcome.result : null;
  const chart = useMemo(() => (result === null ? null : emissionRanges(result)), [result]);

  const openMethod = (p: Picked): void => {
    if (result === null) return;
    const key = rowKey(result, p.dataIndex);
    const target = document.getElementById(key === "net" ? "method-kiln" : `method-${key ?? ""}`);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const change = result === null ? null : result.net.point - start.net.point;
  const kilnTonnes = result?.sources.find((s) => s.key === "kiln")?.co2e.point ?? 0;
  const paddyTonnes = result?.sources.find((s) => s.key === "paddy")?.co2e.point ?? 0;
  const boilerTonnes = result?.sources.find((s) => s.key === "boiler")?.co2e.point ?? 0;
  const positive = (v: string): number => {
    const x = Number(v);
    return Number.isFinite(x) && x > 0 ? x : 0;
  };
  const bricks = Number(form.bricks);

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Inputs</h2>
          <Button
            variant="outline"
            onClick={() => {
              setForm(START);
            }}
          >
            Back to the starting inputs
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          The starting inputs describe no real kiln, farm, factory or forest. Two come from sources:
          bricks fired by a typical zig-zag kiln in a year ({KILN_BRICKS_WHERE}) and the default
          South Asian rice season of {RICE_DAYS.value} days ({RICE_DAYS.lower} to {RICE_DAYS.upper},
          2019 Refinement, {RICE_DAYS.where.split(",")[0]}).
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="gap-4 p-5">
            <strong className="text-base">Brick kiln</strong>
            <Field id="kiln" label="Kiln">
              <select
                id="kiln"
                className={SELECT}
                value={form.kiln}
                onChange={(e) => {
                  set("kiln", e.target.value as Kiln);
                }}
              >
                {options(KILN_LABEL)}
              </select>
            </Field>
            <Field id="bricks" label="Bricks fired in a year">
              <Input
                id="bricks"
                type="number"
                min={0}
                step={100000}
                value={form.bricks}
                onChange={(e) => {
                  set("bricks", e.target.value);
                }}
              />
            </Field>
            <p className="text-xs text-muted-foreground">
              A typical {KILN_LABEL[form.kiln].toLowerCase()} fires{" "}
              {KILN_BRICKS[form.kiln].toLocaleString("en")} bricks a year.{" "}
              <button
                type="button"
                className="text-primary underline"
                onClick={() => {
                  set("bricks", String(KILN_BRICKS[form.kiln]));
                }}
              >
                Use that
              </button>
              . Keep the number to compare kilns on the same output.
            </p>
          </Card>

          <Card className="gap-4 p-5">
            <strong className="text-base">Rice paddy</strong>
            <div className="grid grid-cols-2 gap-3">
              <Field id="hectares" label="Hectares">
                <Input
                  id="hectares"
                  type="number"
                  min={0}
                  step={0.1}
                  value={form.hectares}
                  onChange={(e) => {
                    set("hectares", e.target.value);
                  }}
                />
              </Field>
              <Field id="days" label="Days in the field">
                <Input
                  id="days"
                  type="number"
                  min={0}
                  max={366}
                  value={form.days}
                  onChange={(e) => {
                    set("days", e.target.value);
                  }}
                />
              </Field>
            </div>
            <Field id="water" label="Water while the crop grows">
              <select
                id="water"
                className={SELECT}
                value={form.water}
                onChange={(e) => {
                  set("water", e.target.value as WaterRegime);
                }}
              >
                {options(WATER_LABEL)}
              </select>
            </Field>
            <Field id="pre" label="Water before planting">
              <select
                id="pre"
                className={SELECT}
                value={form.preSeason}
                onChange={(e) => {
                  set("preSeason", e.target.value as PreSeason);
                }}
              >
                {options(PRE_SEASON_LABEL)}
              </select>
            </Field>
            <div className="grid grid-cols-[2fr_1fr] gap-3">
              <Field id="amendment" label="Organic matter added">
                <select
                  id="amendment"
                  className={SELECT}
                  value={form.amendment}
                  onChange={(e) => {
                    set("amendment", e.target.value as Amendment | "none");
                  }}
                >
                  <option value="none">None</option>
                  {options(AMENDMENT_LABEL)}
                </select>
              </Field>
              <Field id="amount" label="Tonnes per hectare">
                <Input
                  id="amount"
                  type="number"
                  min={0}
                  step={0.5}
                  disabled={form.amendment === "none"}
                  value={form.amendmentTonnes}
                  onChange={(e) => {
                    set("amendmentTonnes", e.target.value);
                  }}
                />
              </Field>
            </div>
          </Card>

          <Card className="gap-4 p-5">
            <strong className="text-base">Factory boiler</strong>
            <Field id="fuel" label="Fuel">
              <select
                id="fuel"
                className={SELECT}
                value={form.fuel}
                onChange={(e) => {
                  set("fuel", e.target.value as Fuel);
                }}
              >
                {options(FUEL_LABEL)}
              </select>
            </Field>
            <Field id="gj" label="Fuel energy burned in a year (GJ, net calorific value)">
              <Input
                id="gj"
                type="number"
                min={0}
                step={100}
                value={form.gigajoules}
                onChange={(e) => {
                  set("gigajoules", e.target.value);
                }}
              />
            </Field>
          </Card>

          <Card className="gap-4 p-5">
            <strong className="text-base">Mangrove sink</strong>
            <div className="grid grid-cols-2 gap-3">
              <Field id="mha" label="Hectares">
                <Input
                  id="mha"
                  type="number"
                  min={0}
                  step={1}
                  value={form.mangroveHectares}
                  onChange={(e) => {
                    set("mangroveHectares", e.target.value);
                  }}
                />
              </Field>
              <Field id="domain" label="Climate">
                <select
                  id="domain"
                  className={SELECT}
                  value={form.domain}
                  onChange={(e) => {
                    set("domain", e.target.value as Domain);
                  }}
                >
                  {options(DOMAIN_LABEL)}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm" htmlFor="planted">
              <input
                id="planted"
                type="checkbox"
                checked={form.planted}
                onChange={(e) => {
                  set("planted", e.target.checked);
                }}
              />
              Planted or regrowing, so the soil is still gaining carbon
            </label>
            <p className="text-xs text-muted-foreground">
              The platform&apos;s own plots cannot feed this yet: their estimates are a tree-size
              index, and turning them into carbon waits for cited allometric equations.
            </p>
          </Card>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Brick Kiln in 3D</h2>
        <KilnScene
          kiln={form.kiln}
          bricks={Number.isFinite(bricks) && bricks > 0 ? bricks : 0}
          tonnes={kilnTonnes}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Rice Paddy in 3D</h2>
        <PaddyScene
          hectares={positive(form.hectares)}
          days={positive(form.days)}
          water={form.water}
          amendment={form.amendment}
          amendmentTonnes={positive(form.amendmentTonnes)}
          tonnes={paddyTonnes}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Factory Boiler in 3D</h2>
        <BoilerScene
          fuel={form.fuel}
          gigajoules={positive(form.gigajoules)}
          tonnes={boilerTonnes}
        />
      </section>

      {"error" in outcome ? (
        <Card className="p-6 text-sm text-destructive">{outcome.error}</Card>
      ) : (
        result !== null &&
        chart !== null && (
          <>
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Result</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatsCard
                  label="Emitted (t CO2e a year)"
                  value={tonnes(result.emissions.point)}
                  icon={Factory}
                />
                <StatsCard
                  label="Removed (t CO2e a year)"
                  value={tonnes(result.removals.point)}
                  icon={Leaf}
                />
                <StatsCard
                  label="Net (t CO2e a year)"
                  value={tonnes(result.net.point)}
                  icon={Scale}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                95% intervals: emitted {between(result.emissions)}, removed{" "}
                {between(result.removals)}, net {between(result.net)}. A negative net means the
                mangrove takes up more than the three sources give off.
              </p>
              {change !== null && Math.abs(change) > 1e-9 && (
                <p className="text-sm">
                  <Sprout className="mr-1 inline h-4 w-4 text-primary" />
                  Against the starting inputs the net {change < 0 ? "falls" : "rises"} by{" "}
                  {tonnes(Math.abs(change))} t CO2e a year at the published values. This change
                  cannot be verified by the platform: it measures mangrove plots, not kilns, fields
                  or boilers.
                </p>
              )}
              <Chart
                title="Emissions by source against the mangrove removal"
                description="Diamond: the figure at the published factor values. Box: the 95% interval from sampling every factor. Removal is drawn left of zero."
                source={`Simulation of ${DRAWS.toLocaleString("en")} draws (seed ${String(SEED)}) over the cited factors below. Simulated figures, not measurements`}
                option={chart.option}
                table={chart.table}
                filename="emission-simulation"
                height={300}
                onPick={openMethod}
              />
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Method, Factors and Sources</h2>
              <div className="grid gap-4">
                {result.sources.map((s) => (
                  <MethodCard key={s.key} source={s} />
                ))}
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
