import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BasisBadge, Split } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PlotTwin } from "@/components/PlotTwin";
import { percent, report, whole } from "@/lib/estimates";
import { plots } from "@/lib/plots";
import { saplingsOf, treesOf } from "@/lib/trees";

const CONTEXT_LIMIT = 90;

const MODES = [
  { name: "Drone", live: true },
  { name: "Field walk", live: true },
  { name: "Inspect", live: false },
  { name: "Carbon", live: false },
  { name: "Underground", live: false },
  { name: "Time", live: false },
  { name: "Evidence", live: false },
] as const;

interface Props {
  readonly searchParams: Promise<{ plot?: string }>;
}

export default async function PreviewTwin({ searchParams }: Props) {
  const { plot: asked } = await searchParams;
  const all = plots.features.map((f) => f.properties).filter((p) => treesOf(p.id).length > 0);
  const chosen = all.find((p) => p.id === asked) ?? all.find((p) => p.id === "WT5P1SP1") ?? all[0];
  if (chosen === undefined) return null;

  const trees = treesOf(chosen.id);
  const saplings = saplingsOf(chosen.id);
  const context = all
    .filter((p) => p.site === chosen.site && p.id !== chosen.id)
    .flatMap((p) => treesOf(p.id))
    .slice(0, CONTEXT_LIMIT);
  const estimate = report.plots.find((p) => p.id === chosen.id);
  const sites = [...new Set(all.map((p) => p.site))].sort();
  const species = new Map<string, number>();
  for (const t of [...trees, ...saplings])
    species.set(t.species, (species.get(t.species) ?? 0) + 1);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav
        className="mb-6 flex items-center gap-1 text-sm text-muted-foreground"
        aria-label="Breadcrumb"
      >
        <Link href="/" className="hover:text-primary">
          Home
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span>Plot twin</span>
        <ChevronRight className="h-4 w-4" />
        <span className="font-mono text-foreground">{chosen.id}</span>
      </nav>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-accent-foreground/70">{chosen.site}</p>
          <h1 className="text-3xl font-bold tracking-tight">Plot {chosen.id}</h1>
        </div>
        <form method="get" className="flex items-center gap-2">
          <label className="text-sm text-muted-foreground" htmlFor="plot">
            Plot
          </label>
          <select
            id="plot"
            name="plot"
            defaultValue={chosen.id}
            className="h-8 rounded-lg border bg-background px-2 text-sm"
          >
            {sites.map((site) => (
              <optgroup key={site} label={site}>
                {all
                  .filter((p) => p.site === site)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <Button type="submit">Show</Button>
        </form>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" aria-label="Viewing modes">
        {MODES.map((m) => (
          <Badge
            key={m.name}
            variant={m.live ? "default" : "outline"}
            className="h-7 px-3 text-sm font-normal"
          >
            {m.name}
            {m.live ? "" : " (planned)"}
          </Badge>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PlotTwin
          plotId={chosen.id}
          trees={trees}
          saplings={saplings}
          context={context}
          position={chosen.position}
        />

        <div className="space-y-6">
          <Card className="gap-3 p-6">
            <h2 className="text-lg font-semibold">Plot evidence</h2>
            <Table>
              <TableBody>
                <Row k="Site" v={chosen.site} />
                <Row
                  k="Stand age"
                  v={chosen.ageYears === null ? "not recorded" : `${String(chosen.ageYears)} years`}
                />
                <Row k="Tidal position" v={chosen.position ?? "not recorded"} />
                <Row k="Surveyed" v={chosen.surveyedAt ?? "not recorded"} />
                <Row
                  k="Trees and saplings"
                  v={
                    <span className="inline-flex items-center gap-2">
                      {trees.length} and {saplings.length} <BasisBadge basis="Measured" />
                    </span>
                  }
                />
                <Row
                  k="Structure index"
                  v={
                    <span className="inline-flex items-center gap-2">
                      {whole(chosen.structureIndex)} <BasisBadge basis="Measured" />
                    </span>
                  }
                />
              </TableBody>
            </Table>
          </Card>

          <Card className="gap-3 p-6">
            <h2 className="text-lg font-semibold">Estimate and credit</h2>
            {estimate === undefined ? (
              <p className="text-sm text-muted-foreground">
                This plot has no stand age or tidal position, so it was not modelled.
              </p>
            ) : (
              <>
                <Split
                  estimate={estimate.point}
                  lower={estimate.lower}
                  label="Creditable part against withheld part"
                />
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <BasisBadge basis="Estimated" /> Estimate {whole(estimate.point)}, withheld{" "}
                  {percent(estimate.haircut)}. These are structure index units, not tonnes of
                  carbon.
                </p>
              </>
            )}
          </Card>

          <Card className="gap-3 p-6">
            <h2 className="text-lg font-semibold">Species inventory</h2>
            <Table>
              <TableBody>
                {[...species].map(([name, n]) => (
                  <Row key={name} k={name} v={String(n)} />
                ))}
              </TableBody>
            </Table>
          </Card>

          <Card className="gap-3 p-6">
            <h2 className="text-lg font-semibold">Source and provenance</h2>
            <p className="text-sm text-muted-foreground">
              {plots.source.title}, {plots.source.attribution} {plots.source.licence}.
            </p>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <BasisBadge basis="Drawn" /> Tree positions, crowns, leaves, ground and water are
              drawn, not part of the survey.
            </p>
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="gap-3 p-6">
          <h2 className="text-lg font-semibold">What is measured and what is drawn</h2>
          <p className="text-sm text-muted-foreground">
            <b className="text-foreground">Measured, from the survey:</b> the species, stem diameter
            and height of every tree and sapling, and where the plot is on the map.
          </p>
          <p className="text-sm text-muted-foreground">
            <b className="text-foreground">Drawn, not measured:</b> where each tree stands inside
            the plot, the branches, crowns and leaves (a typical form for the species), the
            breathing roots, the mud surface, the stain on lower stems, and the water, which is set
            by tidal position because the survey did not record the tide. The ferns, creek-bank
            grass and fallen branches come from scanned models. The sky, mud, bark and leaves are
            photographs, so they show what such things look like, not this plot.
          </p>
          <p className="text-sm text-muted-foreground">
            Trees outside the rope were measured in other plots of the same site and are placed only
            for context. The yellow band at 1.3 m on each stem and the orange tape on stakes are
            drawn survey marks. The red and white pole is 2 m. Sky and textures: Poly Haven, CC0.
          </p>
        </Card>

        <Card className="gap-3 p-6">
          <h2 className="text-lg font-semibold">
            Tree records ({trees.length} trees, {saplings.length} saplings)
          </h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plant</TableHead>
                <TableHead>Species</TableHead>
                <TableHead className="text-right">Diameter (cm)</TableHead>
                <TableHead className="text-right">Height (m)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[
                ...trees.map((t, i) => ({ ...t, name: `Tree ${String(i + 1)}` })),
                ...saplings.map((t, i) => ({ ...t, name: `Sapling ${String(i + 1)}` })),
              ].map((t) => (
                <TableRow key={t.name}>
                  <TableCell>{t.name}</TableCell>
                  <TableCell>{t.species}</TableCell>
                  <TableCell className="text-right">{t.dbh}</TableCell>
                  <TableCell className="text-right">{t.height}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  );
}

function Row({ k, v }: { readonly k: string; readonly v: React.ReactNode }) {
  return (
    <TableRow>
      <TableCell className="text-muted-foreground">{k}</TableCell>
      <TableCell className="text-right">{v}</TableCell>
    </TableRow>
  );
}
