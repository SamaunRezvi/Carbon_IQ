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

// The column is drawn to depth scale: 3 px per cm, 1 m deep.
const PX_PER_CM = 3;
const DEPTH_CM = 100;
const COLUMN_X = 34;
const COLUMN_W = 64;
const TOP = 8;

// Light sand for loose soil to dark brown for dense soil, in equal steps of lightness.
const LIGHT = [222, 200, 160] as const;
const DARK = [92, 62, 38] as const;

function shade(bulkDensity: number, [low, high]: readonly [number, number]): string {
  const t = Math.min(1, Math.max(0, (bulkDensity - low) / (high - low)));
  const mix = LIGHT.map((c, i) => Math.round(c + ((DARK[i] ?? c) - c) * t));
  return `rgb(${mix.join(" ")})`;
}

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
  if (soil === null) {
    return (
      <Card id="soil" className="scroll-mt-24 gap-2 p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <Layers className="h-4 w-4 text-primary" /> Soil layers
        </h2>
        <p className="text-sm text-muted-foreground">
          No soil core of plot {plotId} is in the published files, so nothing is shown here.
        </p>
      </Card>
    );
  }

  const disagree = soil.layers.some((l) => l.sample !== null && !l.sample.agrees);
  const range = soil.bulkDensityRange;
  const [low, high] = range;
  const height = y(DEPTH_CM) + 8;
  const summary = soil.layers
    .map((l) =>
      l.sample === null
        ? `${String(l.top)} to ${String(l.bottom)} cm not kept`
        : `${String(l.top)} to ${String(l.bottom)} cm bulk density ${fixed(l.sample.bulkDensity, 2)}`,
    )
    .join("; ");

  return (
    <Card id="soil" className="scroll-mt-24 gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <Layers className="h-4 w-4 text-primary" /> Soil layers
          </h2>
          <p className="text-sm text-muted-foreground">
            The soil cores of plot {plotId}, {soil.sampled} of 5 layers kept, to 1 m deep.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <BasisBadge basis="Measured" /> bulk density, weights, published loss on ignition
          <BasisBadge basis="Drawn" /> the column, to depth scale
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[9rem_minmax(0,1fr)]">
        <figure className="flex flex-col items-center gap-2">
          <svg
            role="img"
            aria-label={`Soil column of plot ${plotId}: ${summary}.`}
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
                    className="fill-muted-foreground text-[9px]"
                  >
                    not kept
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
                <text x={COLUMN_X - 6} y={y(cm) + 3} textAnchor="end" className="text-[9px]">
                  {cm}
                </text>
              </g>
            ))}
            <text
              x={COLUMN_X + COLUMN_W + 6}
              y={y(0) + 8}
              className="fill-muted-foreground text-[9px]"
            >
              cm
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
              <span>{fixed(high, 2)} g cm-3</span>
            </span>
            <span className="block">
              Shade: bulk density, on one scale for every plot. Hatched: the part of the layer the
              core was cut from.
            </span>
          </figcaption>
        </figure>

        <div className="min-w-0 space-y-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Layer (cm)</TableHead>
                <TableHead className="hidden sm:table-cell">Cored (cm)</TableHead>
                <TableHead className="text-right">Bulk density (g cm-3)</TableHead>
                <TableHead className="text-right">Loss on ignition, published (%)</TableHead>
                <TableHead className="text-right">From the weights (%)</TableHead>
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
                    <TableCell colSpan={3} className="text-right text-muted-foreground">
                      No sample kept
                    </TableCell>
                  ) : (
                    <>
                      <TableCell className="text-right">{fixed(l.sample.bulkDensity, 2)}</TableCell>
                      <TableCell className="text-right">{fixed(l.sample.loi, 2)}</TableCell>
                      <TableCell className="text-right">
                        {fixed(l.sample.loiFromWeights, 2)}
                        {!l.sample.agrees && (
                          <span className="ml-1 text-xs text-amber-700 dark:text-amber-400">
                            differs
                          </span>
                        )}
                      </TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <p className="text-sm text-muted-foreground">
            Shows what the cores recorded. Does not show soil carbon, roots or below-ground biomass:
            loss on ignition is not turned into carbon until the source paper&apos;s method has been
            read. &quot;From the weights&quot; is the weight lost on ignition as a share of the dry
            weight, worked out here from the two published weights.
          </p>
          {disagree && (
            <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
              In this plot the published loss on ignition differs from the figure the weights give.
              That is so for most plantation samples, while in the Sundarbans reference file the two
              always agree. Both are shown and neither is used for carbon.
            </p>
          )}
          {soil.setAside.length > 0 && (
            <details className="text-sm text-muted-foreground">
              <summary className="cursor-pointer">
                Rows carrying this plot&apos;s ids left out at import ({soil.setAside.length})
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
            Source:{" "}
            <a href={source.url} target="_blank" rel="noreferrer" className="underline">
              {source.title}
            </a>
            , {source.attribution} Soil files.
          </p>
        </div>
      </div>
    </Card>
  );
}
