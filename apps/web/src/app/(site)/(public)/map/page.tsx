import type { Metadata } from "next";
import { AtlasMap, type PlotEstimate } from "@/components/map/AtlasMap";
import { report } from "@/lib/estimates";
import { plots } from "@/lib/plots";
import { soldPlots } from "@/lib/server/sold";
import { treesOf } from "@/lib/trees";

export const metadata: Metadata = { title: "Map of surveyed plots" };

interface Props {
  readonly searchParams: Promise<{ plot?: string }>;
}

export default async function MapPage({ searchParams }: Props) {
  const { plot } = await searchParams;
  const ids = plots.features.map((f) => f.properties.id);
  const sold = [...(await soldPlots())];
  const estimates: Record<string, PlotEstimate> = {};
  for (const e of report.plots) estimates[e.id] = { point: e.point, lower: e.lower };
  return (
    <AtlasMap
      plots={plots}
      estimates={estimates}
      sold={sold}
      twins={ids.filter((id) => treesOf(id).length > 0)}
      initial={plot !== undefined && ids.includes(plot) ? plot : null}
    />
  );
}
