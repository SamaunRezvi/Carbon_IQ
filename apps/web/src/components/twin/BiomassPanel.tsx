import { Leaf } from "lucide-react";
import { BasisBadge } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import { InventoryCheck } from "./InventoryCheck";
import { StandStructure } from "./StandStructure";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BIOMASS_PAPER,
  CARBON_FRACTION,
  EQUATIONS,
  PLOT_RADIUS,
  ROOT_EQUATION,
  WOOD_DENSITY,
  plotBiomass,
  treeBiomass,
  type StandBiomass,
  type TreeInput,
} from "@/lib/biomass";

const one = (v: number): string => v.toFixed(1);
const area = (radius: number): string => String(Math.round(Math.PI * radius * radius));

function Stand({ label, stand, radius }: { label: string; stand: StandBiomass; radius: number }) {
  return (
    <div className="space-y-2 rounded-md border p-4">
      <p className="text-sm font-semibold">
        {label}{" "}
        <span className="font-normal text-muted-foreground">
          ({stand.stems} measured in a {radius} m circle, {area(radius)} m&sup2;)
        </span>
      </p>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Above ground</dt>
          <dd className="font-semibold tabular-nums">{one(stand.agb)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Roots</dt>
          <dd className="font-semibold tabular-nums">{one(stand.bgb)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Carbon</dt>
          <dd className="font-semibold tabular-nums">{one(stand.carbon)}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">Biomass in Mg ha-1, carbon in Mg C ha-1.</p>
    </div>
  );
}

/** Mode 4 of the plot twin: biomass and carbon of the measured stems, with the paper's equations. */
export function BiomassPanel({
  plotId,
  trees,
  saplings,
  source,
  onShowColour,
}: {
  readonly plotId: string;
  readonly trees: readonly TreeInput[];
  readonly saplings: readonly TreeInput[];
  readonly source: { readonly title: string; readonly attribution: string; readonly url: string };
  /** Turns on the biomass carbon colour in the 3D view. */
  readonly onShowColour?: (() => void) | undefined;
}) {
  const plot = plotBiomass(trees, saplings);
  const bySpecies = new Map<string, { stems: number; carbon: number }>();
  for (const t of [...trees, ...saplings]) {
    const row = bySpecies.get(t.species) ?? { stems: 0, carbon: 0 };
    row.stems += 1;
    row.carbon += treeBiomass(t).carbon;
    bySpecies.set(t.species, row);
  }
  const species = [...bySpecies].sort((a, b) => b[1].carbon - a[1].carbon);
  const totalKg = species.reduce((s, [, r]) => s + r.carbon, 0);
  const outside = plot.trees.outsideRange + plot.saplings.outsideRange;

  return (
    <Card id="biomass" className="scroll-mt-24 gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <Leaf className="h-4 w-4 text-primary" /> Biomass and carbon
          </h2>
          <p className="text-sm text-muted-foreground">
            Trees and saplings of plot {plotId}, worked out with the equations the source paper used
            for these plots.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <BasisBadge basis="Measured" /> species, diameter, height
          <BasisBadge basis="Estimated" /> biomass and carbon
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-md border bg-muted/40 px-4 py-3">
        <span className="text-sm text-muted-foreground">Biomass carbon, trees and saplings</span>
        <span className="text-2xl font-semibold tabular-nums">{one(plot.carbon)}</span>
        <span className="text-sm text-muted-foreground">Mg C ha-1</span>
        <BasisBadge basis="Estimated" />
        <span className="basis-full text-xs text-muted-foreground">
          Across the equations of the paper&apos;s Table S1 that fit these data:{" "}
          {one(plot.spread[0])} to {one(plot.spread[1])} Mg C ha-1. That is how far the choice of
          equation moves the figure, not a confidence interval. The lower bound in Plot evidence is
          a different quantity, the structure index, and is the one a credit would use.
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Stand label="Trees" stand={plot.trees} radius={PLOT_RADIUS.tree} />
        <Stand label="Saplings" stand={plot.saplings} radius={PLOT_RADIUS.sapling} />
      </div>

      <InventoryCheck plotId={plotId} agb={plot.trees.agb + plot.saplings.agb} />

      <StandStructure
        plotId={plotId}
        trees={trees}
        saplings={saplings}
        source={`${source.title}, ${source.attribution}`}
        onShowColour={onShowColour}
      />

      {species.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Species</TableHead>
              <TableHead className="text-right">Stems</TableHead>
              <TableHead className="hidden sm:table-cell">Equation</TableHead>
              <TableHead className="text-right">Carbon (kg C)</TableHead>
              <TableHead className="text-right">Share</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {species.map(([name, row]) => (
              <TableRow key={name}>
                <TableCell>
                  <i>{name}</i>
                </TableCell>
                <TableCell className="text-right">{row.stems}</TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">
                  {EQUATIONS[treeBiomass({ species: name, dbh: 10, height: 10 }).equation].name}
                </TableCell>
                <TableCell className="text-right">{one(row.carbon)}</TableCell>
                <TableCell className="text-right">
                  {totalKg > 0 ? `${((row.carbon / totalKg) * 100).toFixed(0)}%` : "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer">Method and parameters</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Above ground, <i>Sonneratia apetala</i>: {EQUATIONS["mahmood-apetala"].name},{" "}
            <span className="font-mono text-xs">{EQUATIONS["mahmood-apetala"].form}</span>, fitted
            for {EQUATIONS["mahmood-apetala"].range}.
          </li>
          <li>
            Above ground, every other species: {EQUATIONS["chave-mangrove"].name},{" "}
            <span className="font-mono text-xs">{EQUATIONS["chave-mangrove"].form}</span>.
          </li>
          <li>
            Roots: {ROOT_EQUATION.name},{" "}
            <span className="font-mono text-xs">{ROOT_EQUATION.form}</span>.
          </li>
          <li>
            D is the stem diameter at breast height in cm, H the height in m, rho the wood density,{" "}
            {WOOD_DENSITY} g cm-3, the site average the paper used for every species. Biomass is in
            kg per stem.
          </li>
          <li>
            Carbon is {CARBON_FRACTION.stem} of above-ground and {CARBON_FRACTION.root} of root
            biomass. Trees (diameter 10 cm and up) were measured in a {PLOT_RADIUS.tree} m circle
            and saplings in a {PLOT_RADIUS.sapling} m circle, so each is scaled to a hectare from
            its own circle.
          </li>
          <li>
            Check: with these equations the published files give plantation tree carbon of 35.9,
            42.2 and 71.9 Mg C ha-1 for the East, Central and West coasts, against 33.4, 41.9 and
            68.8 in the paper&apos;s Table 1, and sapling carbon of 15.7, 10.6 and 9.1 against 17.9,
            10.9 and 8.
          </li>
          <li>
            Second source: the same three equations, with the same units (D in cm, rho in g cm-3,
            biomass in kg), are used by the Bangladesh Forest Inventory (Forest Department and FAO):
            Estimation Procedures v4, Table 7, and its 2019 analysis R script. The Mahmood et al.
            (2019) abstract gives the same S. apetala equation, and Kauffman and Donato (2012), the
            protocol the paper followed, prints the Chave and Komiyama equations with the same
            coefficients and units (pages 22 and 26), the 0.39 root carbon default (page 26) and the
            0.752 site average wood density (Table 5). The full texts of the three papers have not
            been read.
          </li>
        </ul>
      </details>
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer">Limits of this estimate</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            The paper gives no prediction interval for the equations, so none is shown. The range
            above only compares the equations of Table S1 that fit the data; the Sundarbans equation
            is left out because it needs each species&apos; own wood density.
          </li>
          <li>One wood density for every species, as in the paper.</li>
          <li>
            The Bangladesh Forest Inventory makes two other choices: each species&apos; own wood
            density, and 0.50 carbon in roots instead of 0.39. Its figures are therefore not
            directly comparable with these.
          </li>
          <li>
            {outside === 0
              ? "Every S. apetala stem here lies inside the range its equation was fitted on."
              : `${String(outside)} S. apetala ${outside === 1 ? "stem lies" : "stems lie"} outside the range its equation was fitted on; ${outside === 1 ? "it is" : "they are"} still worked out with it.`}
          </li>
          {saplings.length === 0 && (
            <li>
              No saplings are recorded under this plot&apos;s id in the published files, so its
              sapling carbon is shown as 0.
            </li>
          )}
          <li>
            Dead wood, litter and soil are not included; the soil layers are shown below. No biomass
            figure enters a credit.
          </li>
        </ul>
      </details>
      <p className="text-xs text-muted-foreground">
        Measurements:{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className="underline">
          {source.title}
        </a>
        , {source.attribution} Equations and parameters:{" "}
        <a href={BIOMASS_PAPER.url} target="_blank" rel="noreferrer" className="underline">
          {BIOMASS_PAPER.citation}
        </a>
        , {BIOMASS_PAPER.licence}.
      </p>
    </Card>
  );
}
