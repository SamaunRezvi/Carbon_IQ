import type { Metadata } from "next";
import { CloudLightning, Info } from "lucide-react";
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
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";
import { siteStorms, STORM_SOURCE, STORM_YEARS } from "@/lib/storms";

export const metadata: Metadata = { title: "Storm exposure" };

export default async function StormsPage() {
  const tr = tx(await requestLocale());
  const sites = siteStorms().sort(
    (a, b) => b.hurricane.length - a.hurricane.length || b.gale.length - a.gale.length,
  );
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{tr("Storm exposure")}</h1>
          <BasisBadge basis="Measured" />
        </div>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "A credit only lasts while the forest stands. Cyclones are the main threat on this coast, so this page counts the storms whose winds reached each site from {first} to {last}, from the international best-track record.",
            { first: STORM_YEARS.first, last: STORM_YEARS.last },
          )}
        </p>
      </div>

      <Card className="gap-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <CloudLightning className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">{tr("Storms that reached each site")}</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Site")}</TableHead>
              <TableHead className="text-right">{tr("Gale-force storms")}</TableHead>
              <TableHead className="text-right">{tr("About once every")}</TableHead>
              <TableHead className="text-right">{tr("Hurricane-force storms")}</TableHead>
              <TableHead>{tr("Which")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sites.map((s) => (
              <TableRow key={s.site}>
                <TableCell className="font-medium">{s.site}</TableCell>
                <TableCell className="text-right">{s.gale.length}</TableCell>
                <TableCell className="text-right">
                  {s.galeEvery === null
                    ? ""
                    : tr("{years} years", { years: s.galeEvery.toFixed(1) })}
                </TableCell>
                <TableCell className="text-right font-semibold">{s.hurricane.length}</TableCell>
                <TableCell>
                  {s.hurricane.map((h) => `${h.name} ${String(h.year)}`).join(", ")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-xs text-muted-foreground">
          {tr(
            "Gale force is 34 knots (63 km/h) or more, hurricane force 64 knots (119 km/h) or more.",
          )}
        </p>
      </Card>

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-2">
          <p>
            {tr(
              "How it is worked out: every storm fix carries the distance that gale-force and hurricane-force winds reached in each of four directions. The track is followed in quarter-hour steps between fixes, and a site counts as reached when its centre lay inside that distance. No distance was chosen by us. The distances start in {first}, so older storms are not counted.",
              { first: STORM_YEARS.first },
            )}
          </p>
          <p>
            {tr(
              "What it does not say: wind is not damage. How much forest a storm kills depends on the surge, the stand and the shore. This page does not yet set a buffer share for credits, and loss of mangrove seen from satellites is not measured here yet.",
            )}
          </p>
          <p>
            {tr("Source:")}{" "}
            <a href={STORM_SOURCE.url} className="text-primary underline">
              {STORM_SOURCE.title}
            </a>
            . {STORM_SOURCE.attribution}. {STORM_SOURCE.radii}.{" "}
            {tr("Retrieved {date}.", { date: STORM_SOURCE.retrievedAt })}
          </p>
        </div>
      </div>
    </div>
  );
}
