import type { Metadata } from "next";
import Link from "next/link";
import { Info, TrendingUp } from "lucide-react";
import { BasisBadge } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HORIZONS, siteForecasts } from "@/lib/forecast";
import { AGE_RANGE, GROWTH_PAPER } from "@/lib/growth";
import { whole } from "@/lib/estimates";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Carbon forecast" };

export default async function ForecastPage() {
  const tr = tx(await requestLocale());
  const sites = siteForecasts();
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{tr("Carbon forecast")}</h1>
          <BasisBadge basis="Indicative" />
        </div>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "How the tree and sapling carbon of the plots that may be offered would change as the stand gets older, if it follows the published regional curve.",
          )}
        </p>
      </div>

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {tr(
            "Each plot starts from its measured stems. Its tonnes are then scaled by how much the regional biomass curve of {paper} rises between the plot's age now and its age later. The curve was fitted on plots of different ages surveyed once, not on one plot followed over time, and it stops at {max} years, so nothing is drawn beyond that. Soil carbon is left out because its link with age is not significant. This is a formula applied to measured data, not machine learning, and no credit amount is promised: a credit would still rest on a lower bound and a verified record.",
            { paper: GROWTH_PAPER.citation, max: AGE_RANGE[1] },
          )}
        </p>
      </div>

      <Card className="gap-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <TrendingUp className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">{tr("Tonnes of CO2e per hectare by site")}</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Site")}</TableHead>
              <TableHead className="text-right">{tr("Plots")}</TableHead>
              {HORIZONS.map((h) => (
                <TableHead key={h} className="text-right">
                  {h === 0 ? tr("Now") : tr("In {years} years", { years: h })}
                </TableHead>
              ))}
              <TableHead className="text-right">{tr("Curve fit (R2)")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sites.map((s) => (
              <TableRow key={s.site}>
                <TableCell>
                  {s.site} <span className="text-muted-foreground">({tr(s.region)})</span>
                </TableCell>
                <TableCell className="text-right">{s.plots}</TableCell>
                {s.mean.map((v, i) => (
                  <TableCell key={HORIZONS[i]} className="text-right">
                    {whole(v)}
                    {s.cappedAt[i] ? " *" : ""}
                  </TableCell>
                ))}
                <TableCell className="text-right">{s.r2.toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-sm text-muted-foreground">
          {tr(
            "* At least one plot of the site would be past {max} years, so it is held at the last age the curve covers. Sites listed are those where the lower bound held for enough plots.",
            { max: AGE_RANGE[1] },
          )}
        </p>
        <p className="text-sm">
          <Link href="/twin" className="text-primary underline">
            {tr("See one plot over time in the plot twin")}
          </Link>
        </p>
      </Card>
    </div>
  );
}
