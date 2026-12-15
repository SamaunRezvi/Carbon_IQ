import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PlotBuilder, type Starter } from "@/components/twin/PlotBuilder";
import { report } from "@/lib/estimates";
import { isMisspelt } from "@/lib/local-names";
import type { Stand } from "@/lib/my-plot";
import { locationOf, plots } from "@/lib/plots";
import { saplingsOf, treesOf } from "@/lib/trees";
import data from "@/data/trees.json";
import { tx } from "@/lib/messages/workspace";
import { requireSignIn } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = {
  title: "Build your own plot",
  description:
    "Describe a mangrove stand and its trees, see it in 3D, and get an indicative figure read off surveyed stands.",
};

const CONTEXT_LIMIT = 90;

export default async function BuildPage() {
  await requireSignIn("/twin/build");
  const tr = tx(await requestLocale());
  const estimates = new Map(report.plots.map((p) => [p.id, p]));
  const surveyed = plots.features.map((f) => f.properties);

  const stands: Stand[] = surveyed.flatMap((p) => {
    const e = estimates.get(p.id);
    return e === undefined || p.ageYears === null
      ? []
      : [{ site: p.site, position: p.position, ageYears: p.ageYears, point: e.point }];
  });
  const quantiles = Object.fromEntries(
    report.sites.flatMap((s) => (s.quantile === null ? [] : [[s.site, s.quantile] as const])),
  );
  const sites = [...new Set(stands.map((s) => s.site))].filter((s) => s in quantiles).sort();

  // For each site and tidal position, the surveyed plot of middle size, to start from.
  const starters: Record<string, Starter> = {};
  for (const site of sites) {
    for (const position of ["Seaside", "Middle", "Landward"]) {
      const here = surveyed
        .filter((p) => p.site === site && p.position === position && treesOf(p.id).length > 0)
        .sort((a, b) => a.structureIndex - b.structureIndex);
      const mid = here[Math.floor(here.length / 2)];
      if (mid !== undefined) {
        starters[`${site}|${position}`] = {
          id: mid.id,
          location: locationOf(mid.id),
          ageYears: mid.ageYears,
          trees: treesOf(mid.id),
          saplings: saplingsOf(mid.id),
        };
      }
    }
  }
  const context = Object.fromEntries(
    sites.map((site) => [
      site,
      surveyed
        .filter((p) => p.site === site)
        .flatMap((p) => treesOf(p.id))
        .slice(0, CONTEXT_LIMIT),
    ]),
  );
  const species = data.species.filter((s) => !isMisspelt(s));

  return (
    <div className="mx-auto max-w-[96rem] px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
      <nav
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground"
        aria-label={tr("Breadcrumb")}
      >
        <Link href="/" className="hover:text-primary">
          {tr("Home")}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link href="/twin" className="hover:text-primary">
          {tr("Plot twin")}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">{tr("Build your own")}</span>
      </nav>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight">{tr("Build your own plot")}</h1>
        <p className="mt-2 text-muted-foreground">
          {tr(
            "Describe a mangrove stand and the trees in it. You get the structure index of your trees, an indicative figure read off the surveyed stands nearest to yours, and a 3D twin with its own spoken story. Nothing made here is creditable: a credit needs a field survey.",
          )}
        </p>
      </div>
      <PlotBuilder
        sites={sites}
        stands={stands}
        quantiles={quantiles}
        starters={starters}
        context={context}
        species={species}
        source={{
          title: plots.source.title,
          attribution: plots.source.attribution,
          licence: plots.source.licence,
          url: plots.source.url,
        }}
      />
    </div>
  );
}
