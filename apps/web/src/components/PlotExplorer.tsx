"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { type PlotCollection, summarizeSites } from "../lib/plots";
import { PlotMap, STAND_COLOUR } from "./PlotMap";

export function PlotExplorer({ plots }: { readonly plots: PlotCollection }) {
  const [site, setSite] = useState<string | null>(null);
  const sites = useMemo(() => summarizeSites(plots), [plots]);

  const row = (active: boolean) =>
    cn(
      "flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted",
      active && "bg-primary/10 font-semibold text-primary",
    );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Surveyed Plots</h1>
        <p className="mt-2 text-muted-foreground">
          Each point is one surveyed subplot from a published dataset. Click a point for its record.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Card className="max-h-[70vh] gap-4 overflow-y-auto p-4">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <li className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ background: STAND_COLOUR.plantation }}
              />
              Plantation
            </li>
            <li className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ background: STAND_COLOUR.reference }}
              />
              Reference (Sundarbans)
            </li>
          </ul>
          <ul className="space-y-1">
            <li>
              <button
                type="button"
                aria-pressed={site === null}
                className={row(site === null)}
                onClick={() => {
                  setSite(null);
                }}
              >
                <span>All sites</span>
                <span>{plots.features.length}</span>
              </button>
            </li>
            {sites.map((s) => (
              <li key={s.site}>
                <button
                  type="button"
                  aria-pressed={site === s.site}
                  className={row(site === s.site)}
                  onClick={() => {
                    setSite(s.site);
                  }}
                >
                  <span>
                    {s.site}
                    <small className="block text-xs font-normal text-muted-foreground">
                      {s.region}
                    </small>
                  </span>
                  <span>{s.count}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Data: Uddin and Lovelock, Figshare, 2023 (CC BY 4.0). Base map: OpenStreetMap
            contributors, served by OpenFreeMap.
          </p>
        </Card>

        <div className="h-[70vh] min-h-[24rem] overflow-hidden rounded-xl ring-1 ring-foreground/10">
          <PlotMap plots={plots} site={site} />
        </div>
      </div>
    </div>
  );
}
