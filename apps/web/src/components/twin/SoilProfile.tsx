import { Layers } from "lucide-react";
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
import type { SoilProfile as Profile } from "@/lib/soil";
import { shade } from "@/lib/soil-shade";
import { SoilCore3D } from "./SoilCore3D";
import { useTr } from "@/components/i18n/tr-provider";

// The column is drawn to depth scale: 3 px per cm, 1 m deep.
const PX_PER_CM = 3;
const DEPTH_CM = 100;
const COLUMN_X = 34;
const COLUMN_W = 64;
const TOP = 8;

const y = (cm: number): number => TOP + cm * PX_PER_CM;
const fixed = (v: number, places: number): string => v.toFixed(places);

/** Mode 5 of the plot twin: what the soil cores of this plot recorded, layer by layer. */
export function SoilProfile({
  plotId,
  soil,
  source,
}: {
  readonly plotId: string;
  readonly soil: Profile | null;
  readonly source: { readonly title: string; readonly attribution: string; readonly url: string };
}) {
  const tr = useTr();
  if (soil === null) {
    return (
      <Card id="soil" className="scroll-mt-24 gap-2 p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <Layers className="h-4 w-4 text-primary" /> {tr("Soil layers")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {tr(
            "No soil core of plot {plotId} is in the published files, so nothing is shown here.",
            { plotId },
          )}
        </p>
      </Card>
    );
  }

  const disagree = soil.layers.some((l) => l.sample !== null && !l.sample.agrees);
  const { carbon, paper } = soil;
  const range = soil.bulkDensityRange;
  const [low, high] = range;
  const height = y(DEPTH_CM) + 8;
  const summary = soil.layers
    .map((l) =>
      l.sample === null
        ? tr("{top} to {bottom} cm not kept", { top: String(l.top), bottom: String(l.bottom) })
        : tr("{top} to {bottom} cm bulk density {v}", {
            top: String(l.top),
            bottom: String(l.bottom),
            v: fixed(l.sample.bulkDensity, 2),
          }),
    )
    .join("; ");

  return (
    <Card id="soil" className="scroll-mt-24 gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <Layers className="h-4 w-4 text-primary" /> {tr("Soil layers")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tr("The soil cores of plot {plotId}, {sampled} of 5 layers kept, to 1 m deep.", {
              plotId,
              sampled: soil.sampled,
            })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <BasisBadge basis="Measured" /> {tr("bulk density, weights, published loss on ignition")}{" "}
          <BasisBadge basis="Estimated" /> {tr("soil organic carbon")} <BasisBadge basis="Drawn" />{" "}
          {tr("the column, to depth scale")}
        </div>
      </div>

      {carbon.estimated > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-md border bg-muted/40 px-4 py-3">
          <span className="text-sm text-muted-foreground">
            {carbon.total === null
              ? tr("Soil organic carbon in {estimated} of 5 layers ({keptDepth} cm)", {
                  estimated: String(carbon.estimated),
                  keptDepth: String(carbon.keptDepth),
                })
              : tr("Soil organic carbon, top 1 m")}
          </span>
          <span className="text-2xl font-semibold tabular-nums">
            {fixed(carbon.total ?? carbon.kept, 1)}
          </span>
          <span className="text-sm text-muted-foreground">{tr("Mg C ha-1")}</span>
          <BasisBadge basis="Estimated" />
          {carbon.total === null && (
            <span className="basis-full text-xs text-muted-foreground">
              {tr("No 1 m figure for this plot:")}{" "}
              {carbon.impossible > 0 ? "a layer has no estimate" : "a layer is missing"}
              {tr(", and filling it in would be a guess.")}
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-[9rem_minmax(0,1fr)] xl:grid-cols-[9rem_15rem_minmax(0,1fr)]">
        <figure className="flex flex-col items-center gap-2">
          <svg
            role="img"
            aria-label={tr("Soil column of plot {plotId}: {summary}.", { plotId, summary })}
            viewBox={`0 0 140 ${String(height)}`}
            className="h-auto w-36"
          >
            <defs>
              <pattern id="cored" width="6" height="6" patternUnits="userSpaceOnUse">
                <path d="M0 6 L6 0" stroke="rgb(255 255 255 / 0.55)" strokeWidth="1.2" />
              </pattern>
            </defs>
            {soil.layers.map((l) => (
              <g key={l.layer}>
                <rect
                  x={COLUMN_X}
                  y={y(l.top)}
                  width={COLUMN_W}
                  height={(l.bottom - l.top) * PX_PER_CM}
                  fill={l.sample === null ? "transparent" : shade(l.sample.bulkDensity, range)}
                  stroke="currentColor"
                  strokeOpacity={l.sample === null ? 0.45 : 0.25}
                  strokeDasharray={l.sample === null ? "4 3" : undefined}
                />
                {l.sample !== null && (
                  <rect
                    x={COLUMN_X + COLUMN_W * 0.3}
                    y={y(l.coredTop)}
                    width={COLUMN_W * 0.4}
                    height={(l.coredBottom - l.coredTop) * PX_PER_CM}
                    fill="url(#cored)"
                    stroke="rgb(255 255 255 / 0.7)"
                  />
                )}
                {l.sample === null && (
                  <text
                    x={COLUMN_X + COLUMN_W / 2}
                    y={y((l.top + l.bottom) / 2) + 3}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[0.85rem]"
                  >
                    {tr("not kept")}
                  </text>
                )}
              </g>
            ))}
            {[0, 10, 30, 50, 75, 100].map((cm) => (
              <g key={cm} className="fill-muted-foreground">
                <line
                  x1={COLUMN_X - 4}
                  x2={COLUMN_X}
                  y1={y(cm)}
                  y2={y(cm)}
                  stroke="currentColor"
                  strokeOpacity={0.5}
                />
                <text x={COLUMN_X - 6} y={y(cm) + 3} textAnchor="end" className="text-[0.85rem]">
                  {cm}
                </text>
              </g>
            ))}
            <text
              x={COLUMN_X + COLUMN_W + 6}
              y={y(0) + 8}
              className="fill-muted-foreground text-[0.85rem]"
            >
              {tr("cm")}
            </text>
          </svg>
          <figcaption className="w-36 space-y-1 text-xs text-muted-foreground">
            <span
              className="block h-2 rounded-sm"
              style={{
                background: `linear-gradient(to right, ${shade(low, range)}, ${shade(high, range)})`,
              }}
              aria-hidden="true"
            />
            <span className="flex justify-between">
              <span>{fixed(low, 2)}</span>
              <span>{tr("{v} g cm-3", { v: fixed(high, 2) })}</span>
            </span>
            <span className="block">
              {tr(
                "Shade: bulk density, on one scale for every plot. Hatched: the part of the layer the core was cut from.",
              )}
            </span>
          </figcaption>
        </figure>

        {soil.sampled > 0 && (
          <SoilCore3D
            layers={soil.layers.map((l) => ({
              top: l.top,
              bottom: l.bottom,
              coredTop: l.coredTop,
              coredBottom: l.coredBottom,
              bulkDensity: l.sample?.bulkDensity ?? null,
            }))}
            bulkDensityRange={range}
            label={tr("Soil core of plot {plotId} in 3D: {summary}.", { plotId, summary })}
          />
        )}

        <div className="min-w-0 sm:col-span-2 xl:order-last xl:col-span-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Layer (cm)")}</TableHead>
                <TableHead className="hidden sm:table-cell">{tr("Cored (cm)")}</TableHead>
                <TableHead className="text-right">{tr("Bulk density (g cm-3)")}</TableHead>
                <TableHead className="text-right">
                  {tr("Loss on ignition, published (%)")}
                </TableHead>
                <TableHead className="text-right">{tr("From the weights (%)")}</TableHead>
                <TableHead className="text-right">{tr("Organic carbon (%)")}</TableHead>
                <TableHead className="text-right">{tr("Carbon (Mg C ha-1)")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {soil.layers.map((l) => (
                <TableRow key={l.layer}>
                  <TableCell className="font-mono">
                    {l.top}-{l.bottom}
                  </TableCell>
                  <TableCell className="hidden font-mono text-muted-foreground sm:table-cell">
                    {l.coredTop}-{l.coredBottom}
                  </TableCell>
                  {l.sample === null ? (
                    <TableCell colSpan={5} className="text-right text-muted-foreground">
                      {tr("No sample kept")}
                    </TableCell>
                  ) : (
                    <>
                      <TableCell className="text-right">{fixed(l.sample.bulkDensity, 2)}</TableCell>
                      <TableCell className="text-right">{fixed(l.sample.loi, 2)}</TableCell>
                      <TableCell className="text-right">
                        {fixed(l.sample.loiFromWeights, 2)}
                        {!l.sample.agrees && (
                          <span className="ml-1 text-xs text-amber-700 dark:text-amber-400">
                            {tr("differs")}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {l.sample.carbon.percent === null ? (
                          <span className="text-xs text-amber-700 dark:text-amber-400">
                            {tr("more than the organic matter")}
                          </span>
                        ) : (
                          fixed(l.sample.carbon.percent, 2)
                        )}
                        {l.sample.carbon.floored && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            {tr("counted as 0")}
                          </span>
                        )}
                        {l.sample.carbon.beyondFit && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            {tr("beyond fit")}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {l.sample.carbon.stock === null ? (
                          <span className="text-muted-foreground">{tr("no estimate")}</span>
                        ) : (
                          fixed(l.sample.carbon.stock, 1)
                        )}
                      </TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="min-w-0 space-y-3 sm:col-span-2 xl:col-span-1">
          <p className="text-sm text-muted-foreground">
            {tr(
              "Organic carbon comes from the published loss on ignition through {equation} of the source paper as printed, %OC = 0.1109 LOI² - 0.4383 LOI + 0.3453, which the authors fitted to 100 samples from these plots run on an elemental analyser (R² 0.72). Each layer's carbon is bulk density times the layer's depth times organic carbon, summed to 1 m as in the paper. Roots and below-ground biomass are not shown. \"From the weights\" is the weight lost on ignition as a share of the dry weight, worked out here from the two published weights.",
              { equation: paper.equation },
            )}
          </p>
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer">{tr("Limits of this estimate")}</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                {tr("The equation was fitted on loss on ignition from {v}% to", {
                  v: paper.fittedLoi[0],
                })}{" "}
                {tr(
                  '{v}%. Layers above that are marked "beyond fit": the paper applies the equation to them too, and so does this page.',
                  { v: paper.fittedLoi[1] },
                )}
              </li>
              <li>
                {tr(
                  "Below about 2.87% the printed equation gives less than zero, so those layers are counted as zero, although the lab measured about 0.5 to 1% carbon at that level.",
                )}
              </li>
              <li>
                {tr(
                  "Where the equation gives more carbon than the organic matter itself, which cannot be, the layer gets no estimate.",
                )}
              </li>
              <li>
                {tr("The curve drawn in the paper's Figure S2 has a constant of")}{" "}
                {tr(
                  "{supplementCons} instead of 0.3453, which would add about 0.74 percentage points of carbon to every layer. The printed form is used because it reproduces the paper's own soil stocks.",
                  { supplementCons: paper.supplementConstant },
                )}
              </li>
            </ul>
          </details>
          {disagree && (
            <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
              {tr(
                "In this plot the published loss on ignition differs from the figure the weights give. That is so for most plantation samples, while in the Sundarbans reference file the two always agree. Carbon uses the published figure: through the equation it gives the paper's soil carbon for the East coast and the Sundarbans, while the weights give plantation stocks under a fifth of the paper's. Why the weights differ is not explained in the paper.",
              )}
            </p>
          )}
          {soil.setAside.length > 0 && (
            <details className="text-sm text-muted-foreground">
              <summary className="cursor-pointer">
                {tr("Rows carrying this plot's ids left out at import ({length})", {
                  length: soil.setAside.length,
                })}
              </summary>
              <ul className="mt-2 space-y-1">
                {soil.setAside.map((s, i) => (
                  <li key={`${s.sampleId}-${String(i)}`}>
                    <span className="font-mono">{s.sampleId}</span>: {s.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="text-xs text-muted-foreground">
            {tr("Source:")}{" "}
            <a href={source.url} target="_blank" rel="noreferrer" className="underline">
              {source.title}
            </a>{" "}
            {tr(", {attribution} Soil files. Method and equation:", {
              attribution: source.attribution,
            })}{" "}
            <a href={paper.url} target="_blank" rel="noreferrer" className="underline">
              {paper.citation}
            </a>
            , {paper.licence}.
          </p>
        </div>
      </div>
    </Card>
  );
}
