"use client";

import { useMemo } from "react";
import { Chart } from "@/components/Chart";
import { useTr } from "@/components/i18n/tr-provider";
import { byAge, composition, heat, siteProfile } from "@/lib/charts";
import { dashPlots } from "@/lib/dashboard-data";
import type { SoldKind } from "@/lib/sold-words";

const MODEL_SOURCE = "estimates.json, from the model service run on the Figshare tree surveys";
const FIELD_SOURCE = "plots.json, from the Figshare tree surveys (Uddin and Lovelock, 2023)";

const spider = siteProfile(null);
const age = byAge(dashPlots);
const cells = heat(dashPlots, null);

/** More views of the same survey: the site profile, age, evidence base and where trees are largest. */
export function OverviewExtra({ marks }: { readonly marks: Readonly<Record<string, SoldKind>> }) {
  const tr = useTr();
  const tiles = useMemo(
    () =>
      composition(dashPlots, marks, {
        plots: tr("plots"),
        sold: tr("sold"),
        soldByYou: tr("you sold"),
        ownedByYou: tr("you own"),
      }),
    [marks, tr],
  );
  return (
    <section aria-label={tr("More charts")} className="grid gap-6 xl:grid-cols-2">
      <Chart
        title={tr("Site profile")}
        description={tr(
          "Five measures per site on a 0 to 100 scale. A larger, rounder shape is a stronger evidence base.",
        )}
        source={MODEL_SOURCE}
        option={spider.option}
        table={spider.table}
        filename="overview-site-profile"
        height={360}
      />
      <Chart
        title={tr("Plots by site and position")}
        description={tr(
          "Each block is a group of surveyed plots, with the plot count. Point at a block to see its site and position. Larger blocks mean more evidence.",
        )}
        source={FIELD_SOURCE}
        option={tiles.option}
        table={tiles.table}
        filename="overview-plots-by-site"
        height={360}
      />
      <Chart
        title={tr("Structure index by stand age")}
        description={tr("One point per plot, split by tidal position.")}
        source={FIELD_SOURCE}
        option={age.option}
        table={age.table}
        filename="overview-structure-by-age"
        height={340}
      />
      <Chart
        title={tr("Median index by site and position")}
        description={tr("Darker cells hold larger trees. Empty cells have no plots.")}
        source={FIELD_SOURCE}
        option={cells.option}
        table={cells.table}
        filename="overview-index-heat"
        height={340}
      />
    </section>
  );
}
