"use client";

import { useMemo, useState } from "react";
import { FlaskConical } from "lucide-react";
import { BasisBadge } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTr } from "@/components/i18n/tr-provider";
import { fixation } from "@/lib/microalgae";

const num = (v: string): number => (v.trim() === "" ? Number.NaN : Number(v));
const kg = (grams: number): string =>
  (grams / 1000).toLocaleString("en", { maximumFractionDigits: 3 });

export function MicroalgaeCalculator() {
  const tr = useTr();
  const [litres, setLitres] = useState("");
  const [days, setDays] = useState("");
  const [productivity, setProductivity] = useState("");
  const [carbonPct, setCarbonPct] = useState("");
  const [fed, setFed] = useState("");

  const result = useMemo(
    () =>
      fixation({
        litres: num(litres),
        days: num(days),
        productivity: num(productivity),
        carbonFraction: num(carbonPct) / 100,
        co2Fed: fed.trim() === "" ? null : num(fed) * 1000,
      }),
    [litres, days, productivity, carbonPct, fed],
  );

  const field = (
    id: string,
    label: string,
    value: string,
    set: (v: string) => void,
    hint?: string,
  ) => (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          set(e.target.value);
        }}
      />
      {hint !== undefined && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <Card className="gap-4 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <FlaskConical className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-semibold">{tr("Carbon dioxide taken up by a culture")}</h2>
        <BasisBadge basis="Entered" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("m-litres", tr("Culture volume (litres)"), litres, setLitres)}
        {field("m-days", tr("Days the culture ran"), days, setDays)}
        {field(
          "m-prod",
          tr("Dry biomass made (g per litre per day)"),
          productivity,
          setProductivity,
        )}
        {field(
          "m-carbon",
          tr("Carbon in the dry biomass (%)"),
          carbonPct,
          setCarbonPct,
          tr("From an elemental analysis of your own biomass."),
        )}
        {field(
          "m-fed",
          tr("CO2 fed over the run, kg (optional)"),
          fed,
          setFed,
          tr("Fill this to see how much of the CO2 you fed ended up in biomass."),
        )}
      </div>
      {result === null ? (
        <p className="text-sm text-muted-foreground">
          {tr(
            "Fill in the first four boxes. Nothing is pre-filled, because the figures depend on the species and the system.",
          )}
        </p>
      ) : (
        <div className="space-y-1 rounded-lg bg-secondary p-4 text-sm">
          <p>{tr("Dry biomass: {value} kg", { value: kg(result.biomassGrams) })}</p>
          <p>{tr("Carbon fixed: {value} kg C", { value: kg(result.carbonGrams) })}</p>
          <p className="font-semibold">
            {tr("Carbon dioxide taken up: {value} kg CO2", { value: kg(result.co2Grams) })}
          </p>
          {result.captured !== null && (
            <p>
              {tr("Share of the CO2 fed that ended up in biomass: {value}%", {
                value: (result.captured * 100).toFixed(1),
              })}
            </p>
          )}
          <p className="text-muted-foreground">
            {tr(
              "The shortcut of 1.88 kg CO2 per kg of dry biomass would give {value} kg CO2 for the same culture.",
              { value: kg(result.shortcutCo2Grams) },
            )}
          </p>
        </div>
      )}
    </Card>
  );
}
