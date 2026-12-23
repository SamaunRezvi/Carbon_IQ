import Link from "next/link";
import { BasisBadge } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/workspace/notices";
import { forecastPlotCodes, HORIZONS, plotCredit } from "@/lib/forecast";
import { percent, whole } from "@/lib/estimates";
import type { Tr } from "@/lib/messages/workspace";

/** A landowner picks a plot and sees its credit at the lower bound now and later. */
export function PlotForecast({ plot, tr }: { readonly plot: string | null; readonly tr: Tr }) {
  const codes = forecastPlotCodes();
  const chosen = plot !== null && codes.includes(plot) ? plot : (codes[0] ?? null);
  const c = chosen === null ? null : plotCredit(chosen);
  const last = HORIZONS.length - 1;
  return (
    <Section
      title={tr("Your plot over the next 20 years")}
      note={tr(
        "Prototype credit at the site's lower bound, in tCO2e per hectare, if the stand grows along the published regional curve and is not cut or lost.",
      )}
    >
      <form method="get" className="flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-sm">
          <span className="block font-medium">{tr("Plot")}</span>
          <select
            name="plot"
            defaultValue={chosen ?? ""}
            className="h-9 rounded-md border bg-background px-2 font-mono"
          >
            {codes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" size="sm">
          {tr("Show")}
        </Button>
      </form>
      {c !== null && (
        <div className="space-y-3">
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <BasisBadge basis="Indicative" />
            {tr("{site}, stand age {age} years, {withheld} withheld", {
              site: c.site,
              age: c.age,
              withheld: percent(c.withheld),
            })}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {HORIZONS.map((h, i) => (
              <div key={h} className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">
                  {h === 0 ? tr("Now") : tr("In {years} years", { years: h })}
                </p>
                <p className="text-2xl font-semibold">
                  {whole(c.credit[i] ?? 0)}
                  {c.capped[i] === true ? " *" : ""}
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm">
            {tr("About {added} tCO2e per hectare more in {years} years.", {
              added: whole((c.credit[last] ?? 0) - (c.credit[0] ?? 0)),
              years: HORIZONS[last] ?? 0,
            })}
          </p>
          {c.capped.some(Boolean) && (
            <p className="text-xs text-muted-foreground">
              {tr("* Held at the last age the growth curve covers.")}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {tr(
              "This is not a promise. A credit for growth is issued only after the plot is measured again and checked.",
            )}{" "}
            <Link href="/forecast" className="text-primary underline">
              {tr("How this is worked out")}
            </Link>{" "}
            <Link href={`/twin?plot=${c.id}#timeline`} className="text-primary underline">
              {tr("See this plot over time in the plot twin")}
            </Link>
          </p>
        </div>
      )}
    </Section>
  );
}
