"use client";

import { RotateCcw, SquareSplitVertical } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BasisBadge } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import type { TreeInput } from "@/lib/biomass";
import {
  BELOW_GROUND_EXAGGERATION,
  sectionLayers,
  sectionLayout,
  sectionPools,
  type SectionLayer,
  type SectionStem,
} from "@/lib/cross-section";
import type { SoilProfile } from "@/lib/soil";
import { shadeRgb } from "@/lib/soil-shade";
import type { SectionView } from "@/lib/twin/cross-section-view";
import { useTr } from "@/components/i18n/tr-provider";

const one = (v: number): string => v.toFixed(1);

/** Mode 5 of the plot twin: a slice through the plot, stems above, soil layers below. */
export function CrossSection({
  plotId,
  trees,
  saplings,
  soil,
}: {
  readonly plotId: string;
  readonly trees: readonly TreeInput[];
  readonly saplings: readonly TreeInput[];
  readonly soil: SoilProfile | null;
}) {
  const tr = useTr();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<SectionView | null>(null);
  const [status, setStatus] = useState<"idle" | "ready" | "failed">("idle");
  const stems = sectionLayout(plotId, trees, saplings);
  const layers = soil === null ? [] : sectionLayers(soil.layers);
  const pools = sectionPools(trees, saplings, soil);
  const range = soil?.bulkDensityRange ?? ([1, 1] as const);
  const label = `Cross-section of plot ${plotId}: ${String(trees.length)} trees and ${String(saplings.length)} saplings above ground, ${soil === null ? "no soil core" : `${String(soil.sampled)} of 5 soil layers`} below, roots drawn.`;
  // The arrays are rebuilt on every render, so the scene is keyed on what they hold.
  const signature = JSON.stringify([plotId, stems, layers, range, label]);

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    const life = { cancelled: false };
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        near.disconnect();
        import("@/lib/twin/cross-section-view")
          .then(({ createSectionView }) => {
            if (life.cancelled) return;
            const [id, s, l, r, text] = JSON.parse(signature) as [
              string,
              SectionStem[],
              SectionLayer[],
              [number, number],
              string,
            ];
            view.current = createSectionView(element, {
              plotId: id,
              stems: s,
              layers: l,
              bulkDensityRange: r,
              label: text,
            });
            setStatus("ready");
          })
          .catch(() => {
            if (!life.cancelled) setStatus("failed");
          });
      },
      { rootMargin: "300px" },
    );
    near.observe(element);
    return () => {
      life.cancelled = true;
      near.disconnect();
      view.current?.dispose();
      view.current = null;
    };
  }, [signature]);

  return (
    <Card id="section" className="scroll-mt-24 gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <SquareSplitVertical className="h-4 w-4 text-primary" /> {tr("Cross-section")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tr(
              "A slice through plot {plotId}: the measured stems above ground, the soil layers of its core below, and roots drawn between.",
              { plotId },
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <BasisBadge basis="Measured" /> {tr("stem height and diameter, bulk density")}{" "}
          <BasisBadge basis="Estimated" /> {tr("carbon")} <BasisBadge basis="Drawn" />{" "}
          {tr("positions, crowns, roots")}
        </div>
      </div>

      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-md border p-3">
          <dt className="text-xs text-muted-foreground">
            {tr("Above ground: stems, branches, leaves")}
          </dt>
          <dd className="text-lg font-semibold tabular-nums">
            {one(pools.above)} <span className="text-sm font-normal">{tr("Mg C ha-1")}</span>
          </dd>
        </div>
        <div className="rounded-md border p-3">
          <dt className="text-xs text-muted-foreground">{tr("Below ground: roots")}</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {one(pools.roots)} <span className="text-sm font-normal">{tr("Mg C ha-1")}</span>
          </dd>
        </div>
        <div className="rounded-md border p-3">
          <dt className="text-xs text-muted-foreground">{tr("Soil organic carbon to 1 m")}</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {pools.soil !== null ? (
              <>
                {one(pools.soil)} <span className="text-sm font-normal">{tr("Mg C ha-1")}</span>
              </>
            ) : soil === null ? (
              <span className="text-sm font-normal text-muted-foreground">
                {tr("No soil core")}
              </span>
            ) : pools.soilKeptDepth > 0 ? (
              <span className="text-sm font-normal">
                {tr("{soilKept} Mg C ha-1 over {soilKeptDepth} cm only", {
                  soilKept: one(pools.soilKept),
                  soilKeptDepth: pools.soilKeptDepth,
                })}
              </span>
            ) : (
              <span className="text-sm font-normal text-muted-foreground">{tr("No estimate")}</span>
            )}
          </dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        {tr(
          "The three pools are shown side by side and not added up: they come from different methods, and the soil figure is from one core near the subplot centre. Biomass carbon is worked out as under Biomass and carbon, soil carbon as under Soil layers.",
        )}
      </p>

      <figure className="flex flex-col gap-2">
        <div className="relative h-[440px] w-full overflow-hidden rounded-md border bg-gradient-to-b from-sky-50 to-background dark:from-slate-900">
          <div ref={host} className="absolute inset-0 text-muted-foreground" />
          {status === "failed" && (
            <p className="absolute inset-0 flex items-center p-4 text-center text-xs text-muted-foreground">
              {tr(
                "The cross-section needs WebGL, which this browser did not start. The figures above and the panels below hold the same data.",
              )}
            </p>
          )}
          {status === "ready" && (
            <button
              type="button"
              onClick={() => view.current?.reset()}
              className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md border bg-background/90 px-2 py-1 text-xs shadow-sm hover:bg-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {tr("Reset view")}
            </button>
          )}
        </div>
        {layers.length > 0 && (
          <ul
            aria-label={tr("Soil layers in the section")}
            className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2 lg:grid-cols-5"
          >
            {layers.map((l) => (
              <li key={l.top} className="flex items-start gap-2">
                <span
                  aria-hidden
                  className="mt-0.5 h-3 w-3 shrink-0 rounded-sm border"
                  style={{
                    background:
                      l.bulkDensity === null
                        ? "transparent"
                        : `rgb(${shadeRgb(l.bulkDensity, range).join(",")})`,
                  }}
                />
                <span>
                  <span className="font-medium">{l.label[0]}</span>
                  <br />
                  <span className="text-muted-foreground">{l.label[1]}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <figcaption className="text-xs text-muted-foreground">
          {tr(
            "Above ground to scale in metres. Below ground drawn {BELOW_GROUND_E} times deeper than it is, so the 1 m of soil can be read; each layer is shaded by its bulk density on the scale of the soil column. Drag to turn, scroll or pinch to zoom.",
            { BELOW_GROUND_E: BELOW_GROUND_EXAGGERATION },
          )}
        </figcaption>
      </figure>

      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer">{tr("What is measured and what is drawn")}</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            {tr(
              "Measured: each stem's height and diameter at breast height, and the bulk density of each soil layer kept from the core. Stems thinner than 6 cm are drawn 6 cm wide.",
            )}
          </li>
          <li>
            {tr(
              "Drawn: where the stems stand (the survey has no positions; trees are spread across the 10 m circle they were measured in and saplings across the 3 m circle), the crowns, and every root. Root shape, spread and depth are not measured; keora and baen are drawn with breathing roots, as those trees have.",
            )}
          </li>
          <li>
            {tr(
              "Estimated: the root carbon in the figure above comes from the stems' diameters with Komiyama et al. (2008), not from the drawn roots.",
            )}
          </li>
          <li>
            {tr(
              "Layers without a kept sample are pale and say so. No water level is recorded for the plots, so none is drawn.",
            )}
          </li>
        </ul>
      </details>
    </Card>
  );
}
