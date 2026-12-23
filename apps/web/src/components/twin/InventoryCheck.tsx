import { BasisBadge } from "@/components/site/bits";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui/table";
import {
  DATASET_AGB,
  DATASET_AGB_SPECIES,
  FOREST_INVENTORY,
  INVENTORY_AGB,
  standKind,
} from "@/lib/forest-inventory";
import { HARVEST_CHECK, SPECIES_SOURCE } from "@/lib/species-allometry";
import { useTr } from "@/components/i18n/tr-provider";

const one = (v: number): string => v.toFixed(1);
const above = (ratio: number): string =>
  `${ratio >= 1 ? "+" : ""}${((ratio - 1) * 100).toFixed(1)}%`;

function Row({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <TableRow>
      <TableHead scope="row" className="h-auto py-2 font-normal whitespace-normal">
        {label}
      </TableHead>
      <TableCell className="text-right tabular-nums">{value}</TableCell>
    </TableRow>
  );
}

/** This plot's above-ground biomass next to the data set mean and the national inventory. */
export function InventoryCheck({ plotId, agb }: { readonly plotId: string; readonly agb: number }) {
  const tr = useTr();
  const kind = standKind(plotId);
  const dataset = DATASET_AGB[kind];
  const stands = kind === "reference" ? tr("Sundarbans reference") : tr("plantation");

  return (
    <section aria-labelledby="inventory-check" className="space-y-2 rounded-md border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="inventory-check" className="text-sm font-semibold">
          {tr("Against the national forest inventory")}
        </h3>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <BasisBadge basis="Estimated" /> {tr("every row")}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {tr("Above-ground biomass of trees and saplings, Mg ha-1 (the same as t ha-1).")}
      </p>
      <Table className="max-w-2xl text-sm">
        <TableBody>
          <TableRow>
            <TableHead scope="row" className="h-auto py-2 font-normal whitespace-normal">
              {tr("This plot, {plotId}", { plotId })}
            </TableHead>
            <TableCell className="text-right font-semibold tabular-nums">{one(agb)}</TableCell>
          </TableRow>
          <TableRow>
            <TableHead scope="row" className="h-auto py-2 font-normal whitespace-normal">
              {tr("Mean of all {subplots} {stands} subplots in this data set", {
                subplots: dataset.subplots,
                stands,
              })}
            </TableHead>
            <TableCell className="text-right tabular-nums">{one(dataset.mean)}</TableCell>
          </TableRow>
          {INVENTORY_AGB[kind].map((f) => (
            <TableRow key={f.label}>
              <TableHead scope="row" className="h-auto py-2 font-normal whitespace-normal">
                {FOREST_INVENTORY.short}, {f.label}{" "}
                <span className="text-xs text-muted-foreground">({f.where})</span>
              </TableHead>
              <TableCell className="text-right tabular-nums">
                {f.agb.toFixed(2)}
                {f.error === undefined ? "" : ` (±${String(f.error)}%)`}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="max-w-3xl text-xs text-muted-foreground">
        {kind === "plantation"
          ? tr(
              "The plantation mean lies within 10% of the inventory's figure for mangrove plantations.",
            )
          : tr(
              "The reference mean is lower than the inventory's Sundarbans zone figure and close to its Sundarban West division.",
            )}{" "}
        {tr(
          "The inventory measured other plots in 2016 to 2019, counted stems from 2 cm diameter, and used each species' own wood density, so this checks scale, not individual plots. A plot-by-plot check needs the inventory's plot data, which are not yet in hand. Source:",
        )}{" "}
        <a
          href={FOREST_INVENTORY.url}
          className="underline underline-offset-2"
          target="_blank"
          rel="noreferrer"
        >
          {FOREST_INVENTORY.citation}
        </a>
        .
      </p>

      <h4 className="pt-2 text-sm font-semibold">
        {tr("Checked against trees that were cut and weighed")}
      </h4>
      <Table className="max-w-2xl text-sm">
        <TableBody>
          <Row
            label={tr("The twin's equations on {trees} weighed trees, against their weight", {
              trees: HARVEST_CHECK.trees,
            })}
            value={above(HARVEST_CHECK.twinOverWeighed)}
          />
          <Row
            label={tr("The twin's equation for Sonneratia apetala on {trees} weighed trees", {
              trees: HARVEST_CHECK.apetalaTrees,
            })}
            value={above(HARVEST_CHECK.apetalaTwinOverWeighed)}
          />
          <Row
            label={tr("Species equations on {trees} weighed trees kept aside to test them", {
              trees: HARVEST_CHECK.validationTrees,
            })}
            value={above(HARVEST_CHECK.speciesOverWeighed)}
          />
          <Row
            label={tr("Mean of the {stands} subplots with species equations, Mg ha-1", { stands })}
            value={one(DATASET_AGB_SPECIES[kind])}
          />
          {kind === "reference" ? (
            <Row
              label={tr(
                "Mean of {plots} Sundarbans inventory plots with species equations, Mg ha-1",
                {
                  plots: HARVEST_CHECK.inventoryPlots,
                },
              )}
              value={one(HARVEST_CHECK.inventoryMeanAgb)}
            />
          ) : null}
        </TableBody>
      </Table>
      <p className="max-w-3xl text-xs text-muted-foreground">
        {kind === "plantation"
          ? tr(
              "Most plantation biomass is Sonneratia apetala, where the twin's equation came close to the weighed trees, and the species equations give nearly the same mean, so the plantation figure does not hang on the choice of equation.",
            )
          : tr(
              "With species equations the reference mean falls further, so the gap to the inventory does not come from the twin's equations, which run high for most species other than Sonneratia apetala. The reference plots hold much Sonneratia apetala, which points to younger stands nearer the shore than the inventory's plots; that is a likely reason, not a tested one.",
            )}{" "}
        {tr("Weighed trees and species equations:")}{" "}
        <a
          href={SPECIES_SOURCE.url}
          className="underline underline-offset-2"
          target="_blank"
          rel="noreferrer"
        >
          {SPECIES_SOURCE.citation}
        </a>
        .
      </p>
    </section>
  );
}
