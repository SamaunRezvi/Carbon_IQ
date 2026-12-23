"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Copy, Plus, Trash2 } from "lucide-react";
import { MangroveTreeIcon, SeedlingIcon } from "@/components/site/plant-icons";
import { BasisBadge, Split } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BREAST_HEIGHT } from "@/lib/breast-height";
import { localName } from "@/lib/local-names";
import {
  LIMITS,
  POSITIONS,
  indicate,
  plantProblem,
  structureIndex,
  type Plant,
  type Position,
  type Stand,
} from "@/lib/my-plot";
import type { TwinTree } from "@/lib/twin/scene";
import { hasSiteMap } from "@/lib/twin/site-map";
import { cn } from "@/lib/utils";
import { settingOf } from "./setting";
import { TwinWorkspace, type Source } from "./TwinWorkspace";
import { useTr } from "@/components/i18n/tr-provider";
import type { Tr } from "@/lib/messages/workspace";

export interface Starter {
  readonly id: string;
  /** Where the surveyed plot lies; a plot built from it is shown at the same place. */
  readonly location: readonly [number, number] | null;
  readonly ageYears: number | null;
  readonly trees: readonly TwinTree[];
  readonly saplings: readonly TwinTree[];
}

interface Props {
  readonly sites: readonly string[];
  readonly stands: readonly Stand[];
  readonly quantiles: Readonly<Record<string, number>>;
  readonly starters: Readonly<Record<string, Starter>>;
  readonly context: Readonly<Record<string, readonly TwinTree[]>>;
  readonly species: readonly string[];
  readonly source: Source;
}

/**
 * Where a built plot is shown: at the surveyed plot of the same site and tidal position, or any
 * surveyed plot of the site when none matches.
 */
function placeFor(
  starters: Readonly<Record<string, Starter>>,
  site: string,
  position: string,
): readonly [number, number] | null {
  const same = starters[`${site}|${position}`]?.location;
  if (same !== undefined && same !== null) return same;
  for (const p of ["Middle", "Seaside", "Landward"]) {
    const other = starters[`${site}|${p}`]?.location;
    if (other !== undefined && other !== null) return other;
  }
  return null;
}

/** A row being edited: sizes stay as typed until they are read. */
interface Row {
  readonly key: number;
  readonly species: string;
  readonly dbh: string;
  readonly height: string;
  readonly sapling: boolean;
}

interface Draft {
  readonly site: string;
  readonly position: Position;
  readonly age: string;
  readonly rows: readonly Row[];
}

interface Built {
  readonly version: number;
  readonly site: string;
  readonly position: Position;
  readonly ageYears: number;
  readonly plants: readonly Plant[];
}

const STORE = "c671-my-plot";
const NONE: readonly TwinTree[] = [];
const whole = (v: number): string => Math.round(v).toLocaleString("en");
const PLACE: Record<Position, string> = {
  Seaside: "Seaside",
  Middle: "Middle",
  Landward: "Landward",
};

/** Where on a site map each tidal position is shown. */
const STANDS: Record<Position, string> = {
  Seaside: "beside open water",
  Middle: "deep inside the forest",
  Landward: "at the inland edge of the forest",
};

let nextKey = 1;
const rowOf = (t: TwinTree, sapling: boolean): Row => ({
  key: nextKey++,
  species: t.species,
  dbh: String(t.dbh),
  height: String(t.height),
  sapling,
});
const plantOf = (r: Row): Plant => ({
  species: r.species,
  dbh: Number(r.dbh),
  height: Number(r.height),
  sapling: r.sapling,
});

const ageProblemOf = (text: string, tr: Tr): string | null => {
  const age = Number(text);
  return text.trim() === "" || !Number.isInteger(age) || age < LIMITS.age[0] || age > LIMITS.age[1]
    ? tr("Stand age must be a whole number from {v} to {v2} years", {
        v: String(LIMITS.age[0]),
        v2: String(LIMITS.age[1]),
      })
    : null;
};

/** Same plants in the same order, whatever their row keys. */
const sameRows = (a: readonly Row[], b: readonly Row[]): boolean =>
  a.length === b.length &&
  a.every((r, i) => {
    const o = b[i];
    return (
      r.species === o?.species &&
      r.dbh === o.dbh &&
      r.height === o.height &&
      r.sapling === o.sapling
    );
  });

function isDraft(v: unknown): v is Draft {
  if (typeof v !== "object" || v === null) return false;
  const d = v as Record<string, unknown>;
  return (
    typeof d.site === "string" &&
    typeof d.position === "string" &&
    POSITIONS.includes(d.position as Position) &&
    typeof d.age === "string" &&
    Array.isArray(d.rows)
  );
}

export function PlotBuilder({
  sites,
  stands,
  quantiles,
  starters,
  context,
  species,
  source,
}: Props) {
  const tr = useTr();
  const firstSite = sites.includes("Hatiya") ? "Hatiya" : (sites[0] ?? "");
  const startFrom = (site: string, position: Position): Row[] => {
    const s = starters[`${site}|${position}`];
    return s === undefined
      ? []
      : [...s.trees.map((t) => rowOf(t, false)), ...s.saplings.map((t) => rowOf(t, true))];
  };
  const [draft, setDraft] = useState<Draft>(() => ({
    site: firstSite,
    position: "Landward",
    age: String(starters[`${firstSite}|Landward`]?.ageYears ?? 20),
    rows: startFrom(firstSite, "Landward"),
  }));
  const [built, setBuilt] = useState<Built | null>(null);
  const [loaded, setLoaded] = useState(false);
  const twinRef = useRef<HTMLDivElement>(null);

  // Bring back what this visitor made last time; it lives only in their browser.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORE);
      const saved: unknown = raw === null ? null : JSON.parse(raw);
      if (isDraft(saved) && sites.includes(saved.site)) {
        const rows = saved.rows.flatMap((r: unknown) => {
          if (typeof r !== "object" || r === null) return [];
          const o = r as Record<string, unknown>;
          return typeof o.species === "string" &&
            typeof o.dbh === "string" &&
            typeof o.height === "string"
            ? [
                {
                  key: nextKey++,
                  species: o.species,
                  dbh: o.dbh,
                  height: o.height,
                  sapling: o.sapling === true,
                },
              ]
            : [];
        });
        setDraft({ ...saved, rows: rows.slice(0, LIMITS.plants) });
      }
    } catch {
      // A damaged or blocked store just means starting fresh.
    }
    setLoaded(true);
  }, [sites]);
  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORE, JSON.stringify(draft));
    } catch {
      // Private browsing can refuse storage; the plot still works for this visit.
    }
  }, [draft, loaded]);

  const age = Number(draft.age);
  const ageProblem = ageProblemOf(draft.age, tr);
  const plants = draft.rows.map(plantOf);
  const problems = draft.rows.map((r) => plantProblem(plantOf(r)));
  const firstProblem = problems.findIndex((p) => p !== null);
  const treeCount = plants.filter((p) => !p.sapling).length;
  const index = structureIndex(plants.filter((_, i) => problems[i] === null));
  const quantile = quantiles[draft.site] ?? 0;
  const figure = useMemo(
    () =>
      ageProblem === null
        ? indicate({ site: draft.site, position: draft.position, ageYears: age }, stands, quantile)
        : null,
    [ageProblem, draft.site, draft.position, age, stands, quantile],
  );
  const ready = ageProblem === null && firstProblem === -1 && treeCount > 0;
  // The twin shows the plot as it was when last built; say so when the form has moved on.
  const stale =
    built !== null &&
    (built.site !== draft.site ||
      built.position !== draft.position ||
      built.ageYears !== age ||
      JSON.stringify(built.plants) !== JSON.stringify(plants));
  const starter = starters[`${draft.site}|${draft.position}`];

  const set = (patch: Partial<Draft>): void => {
    setDraft((d) => ({ ...d, ...patch }));
  };
  const setRow = (key: number, patch: Partial<Row>): void => {
    setDraft((d) => ({ ...d, rows: d.rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) }));
  };
  const add = (sapling: boolean): void => {
    setDraft((d) =>
      d.rows.length >= LIMITS.plants
        ? d
        : {
            ...d,
            rows: [
              ...d.rows,
              {
                key: nextKey++,
                species: d.rows.at(-1)?.species ?? species[0] ?? "",
                dbh: sapling ? "2" : "15",
                height: sapling ? "1.5" : "8",
                sapling,
              },
            ],
          },
    );
  };
  /**
   * Moves the plot to another site or tidal position. Plants and age that are still those of the
   * surveyed plot it started from follow the move to the surveyed plot of the new place, and a
   * twin already on show is drawn again there, since the ground, the stand and the trees differ.
   */
  const moveTo = (site: string, position: Position): void => {
    const from = starters[`${draft.site}|${draft.position}`];
    const to = starters[`${site}|${position}`];
    const untouched =
      draft.rows.length === 0 ||
      (from !== undefined &&
        sameRows(draft.rows, startFrom(draft.site, draft.position)) &&
        draft.age === String(from.ageYears ?? draft.age));
    const next: Draft =
      untouched && to !== undefined
        ? {
            ...draft,
            site,
            position,
            rows: startFrom(site, position),
            age: String(to.ageYears ?? draft.age),
          }
        : { ...draft, site, position };
    setDraft(next);
    if (built === null) return;
    const nextPlants = next.rows.map(plantOf);
    const ok =
      ageProblemOf(next.age, tr) === null &&
      nextPlants.every((p) => plantProblem(p) === null) &&
      nextPlants.some((p) => !p.sapling);
    if (!ok) return;
    setBuilt((b) => ({
      version: (b?.version ?? 0) + 1,
      site,
      position,
      ageYears: Number(next.age),
      plants: nextPlants,
    }));
  };
  const build = (): void => {
    if (!ready) return;
    setBuilt((b) => ({
      version: (b?.version ?? 0) + 1,
      site: draft.site,
      position: draft.position,
      ageYears: age,
      plants,
    }));
    window.setTimeout(() => {
      twinRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const share = figure === null || figure.point === 0 ? null : index / figure.point;
  // Fixed once built, so typing in the form does not rebuild the scene.
  const twin = useMemo(() => {
    if (built === null) return null;
    const f = indicate(
      { site: built.site, position: built.position, ageYears: built.ageYears },
      stands,
      quantiles[built.site] ?? 0,
    );
    return {
      plot: {
        id: "MY-PLOT",
        site: built.site,
        position: built.position,
        location: placeFor(starters, built.site, built.position),
        ageYears: built.ageYears,
        surveyedAt: null,
        structureIndex: structureIndex(built.plants),
      },
      trees: built.plants.filter((p) => !p.sapling),
      saplings: built.plants.filter((p) => p.sapling),
      estimate: f === null ? null : { point: f.point, lower: f.lower, haircut: f.haircut },
    };
  }, [built, stands, quantiles, starters]);

  return (
    <>
      <section id="builder" className="grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card className="gap-6 p-5 sm:p-6">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">{tr("The stand")}</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 text-sm">
                <span className="text-muted-foreground">{tr("Site")}</span>
                <select
                  value={draft.site}
                  onChange={(e) => {
                    moveTo(e.target.value, draft.position);
                  }}
                  className="h-9 w-full rounded-lg border bg-background px-2"
                >
                  {sites.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <div className="space-y-1.5 text-sm">
                <span id="position-label" className="text-muted-foreground">
                  {tr("Tidal position")}
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="position-label"
                  className="grid h-9 grid-cols-3 rounded-lg border p-0.5"
                >
                  {POSITIONS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={draft.position === p}
                      onClick={() => {
                        moveTo(draft.site, p);
                      }}
                      className={cn(
                        "rounded-md text-xs transition sm:text-sm",
                        draft.position === p
                          ? "bg-primary text-primary-foreground"
                          : "hover:bg-muted",
                      )}
                    >
                      {tr(PLACE[p])}
                    </button>
                  ))}
                </div>
              </div>
              <label className="space-y-1.5 text-sm">
                <span className="text-muted-foreground">{tr("Stand age (years)")}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.age[0]}
                  max={LIMITS.age[1]}
                  value={draft.age}
                  aria-invalid={ageProblem !== null}
                  onChange={(e) => {
                    set({ age: e.target.value });
                  }}
                  className="h-9 w-full rounded-lg border bg-background px-2 aria-invalid:border-destructive"
                />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              {hasSiteMap(draft.site) && starter !== undefined && starter.location !== null
                ? tr(
                    "{position}: shown on the maps of {site} near surveyed plot {id}, {v}, with the ground at the level of a {v2} plot.",
                    {
                      position: tr(draft.position),
                      site: draft.site,
                      id: starter.id,
                      v: tr(STANDS[draft.position]),
                      // English reads "a seaside plot"; Bangla takes the translated word.
                      v2:
                        tr(draft.position) === draft.position
                          ? draft.position.toLowerCase()
                          : tr(draft.position),
                    },
                  )
                : settingOf(draft.position, tr)}
            </p>
            {ageProblem !== null && <p className="text-sm text-destructive">{ageProblem}</p>}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {tr("The plants")}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  {tr("{treeCount} trees,", { treeCount })} {draft.rows.length - treeCount}{" "}
                  {tr("saplings")}
                </span>
              </h2>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    add(false);
                  }}
                >
                  <Plus /> {tr("Add a tree")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    add(true);
                  }}
                >
                  <SeedlingIcon className="size-4" /> {tr("Add a sapling")}
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {starter !== undefined && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    set({
                      rows: startFrom(draft.site, draft.position),
                      age: String(starter.ageYears ?? draft.age),
                    });
                  }}
                >
                  <Copy /> {tr("Start from surveyed plot {id}", { id: starter.id })}
                </Button>
              )}
              {draft.rows.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    set({ rows: [] });
                  }}
                >
                  <Trash2 /> {tr("Clear all plants")}
                </Button>
              )}
            </div>

            {draft.rows.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                {tr(
                  "Add trees one by one, or start from a surveyed plot at this site and change it.",
                )}
              </p>
            ) : (
              <div className="max-h-[32rem] overflow-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/80 text-left text-xs text-muted-foreground backdrop-blur">
                    <tr>
                      <th className="px-2 py-2 font-medium">{tr("Tag")}</th>
                      <th className="px-2 py-2 font-medium">{tr("Species")}</th>
                      <th className="px-2 py-2 text-right font-medium">{tr("Diameter (cm)")}</th>
                      <th className="px-2 py-2 text-right font-medium">{tr("Height (m)")}</th>
                      <th className="px-2 py-2">
                        <span className="sr-only">{tr("Remove")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.rows.map((r, i) => {
                      const n = draft.rows
                        .slice(0, i + 1)
                        .filter((x) => x.sapling === r.sapling).length;
                      const tag = `${r.sapling ? "S" : "T"}${String(n)}`;
                      const problem = problems[i] ?? null;
                      return (
                        <tr key={r.key} className="border-t align-top">
                          <td className="px-2 py-1.5 font-mono text-xs leading-8">
                            <span className="flex items-center gap-1">
                              {r.sapling ? (
                                <SeedlingIcon className="h-5 w-5 shrink-0" />
                              ) : (
                                <MangroveTreeIcon className="h-5 w-5 shrink-0" />
                              )}
                              {tag}
                            </span>
                          </td>
                          <td className="px-2 py-1.5">
                            <select
                              aria-label={tr("Species of {tag}", { tag })}
                              value={r.species}
                              onChange={(e) => {
                                setRow(r.key, { species: e.target.value });
                              }}
                              className="h-8 w-full min-w-40 rounded-md border bg-background px-1.5 italic"
                            >
                              {(species.includes(r.species)
                                ? species
                                : [r.species, ...species]
                              ).map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                  {localName(s) === null ? "" : ` (${localName(s) ?? ""})`}
                                </option>
                              ))}
                            </select>
                            {problem !== null && (
                              <p className="mt-1 text-xs text-destructive">{problem}</p>
                            )}
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.1"
                              aria-label={tr("Diameter of {tag} in cm", { tag })}
                              value={r.dbh}
                              onChange={(e) => {
                                setRow(r.key, { dbh: e.target.value });
                              }}
                              className="h-8 w-20 rounded-md border bg-background px-1.5 text-right"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.1"
                              aria-label={tr("Height of {tag} in m", { tag })}
                              value={r.height}
                              onChange={(e) => {
                                setRow(r.key, { height: e.target.value });
                              }}
                              className="h-8 w-20 rounded-md border bg-background px-1.5 text-right"
                            />
                          </td>
                          <td className="px-1 py-1.5">
                            <button
                              type="button"
                              aria-label={tr("Remove {tag}", { tag })}
                              onClick={() => {
                                set({ rows: draft.rows.filter((x) => x.key !== r.key) });
                              }}
                              className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {tr(
                "Diameter is measured across the stem at {BREAST_HEIGHT} m above the ground. Up to",
                { BREAST_HEIGHT },
              )}{" "}
              {tr("{plants} plants. Your plot is saved in this browser only.", {
                plants: LIMITS.plants,
              })}
            </p>
          </div>
        </Card>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="gap-5 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">
                  {tr("Structure index of your trees")}
                </p>
                <p className="text-3xl font-bold">{whole(index)}</p>
              </div>
              <BasisBadge basis="Entered" />
            </div>

            {figure === null ? (
              <p className="border-t pt-4 text-sm text-muted-foreground">
                {ageProblem === null
                  ? tr(
                      "No surveyed stand at this site has an estimate, so there is no indicative figure.",
                    )
                  : tr("Enter a stand age to get an indicative figure.")}
              </p>
            ) : (
              <div className="space-y-3 border-t pt-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">{tr("Indicative lower bound")}</p>
                    <p className="text-2xl font-bold">{whole(figure.lower)}</p>
                  </div>
                  <BasisBadge basis="Indicative" />
                </div>
                <Split
                  estimate={figure.point}
                  lower={figure.lower}
                  label={tr("Indicative share")}
                  keptAs="lower bound"
                />
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  <li>
                    {tr("Indicative estimate {point}, read off {stands}", {
                      point: whole(figure.point),
                      stands: String(figure.stands),
                    })}{" "}
                    {tr("surveyed stands at {site}", { site: draft.site })}{" "}
                    {figure.anyPosition
                      ? tr(" (any tidal position)")
                      : `, ${draft.position.toLowerCase()}`}
                    {figure.from[0] === figure.from[1]
                      ? ` aged ${String(figure.from[0])} years.`
                      : tr(", between ages {v} and {v2}.", {
                          v: String(figure.from[0]),
                          v2: String(figure.from[1]),
                        })}
                  </li>
                  {figure.outside && (
                    <li>
                      {tr(
                        "Your stand age is outside the surveyed ages here, so the nearest one is used rather than guessing beyond the data.",
                      )}
                    </li>
                  )}
                  {figure.anyPosition && (
                    <li>{tr("No surveyed stand at this site has this tidal position.")}</li>
                  )}
                  {share !== null && treeCount > 0 && (
                    <li>
                      {tr("Your trees add up to")}{" "}
                      <b className="text-foreground">{(share * 100).toFixed(0)}%</b>{" "}
                      {tr("of the indicative estimate")}{" "}
                      {index >= figure.lower
                        ? tr(", at or above the indicative lower bound.")
                        : tr(", below the indicative lower bound.")}
                    </li>
                  )}
                </ul>
              </div>
            )}

            <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
              {tr(
                "All figures are in structure index units, not tonnes of carbon or CO2. Turning tree sizes into tonnes needs wood density and an agreed equation for each species, which this version does not apply. Nothing made here is creditable.",
              )}
            </p>

            <Button size="lg" disabled={!ready} onClick={build}>
              <Box /> {built === null ? tr("Build the 3D twin") : tr("Rebuild the 3D twin")}
            </Button>
            {ready && stale && (
              <p className="-mt-3 text-xs text-amber-700">
                {tr("You changed the plot. Rebuild to see the changes in 3D.")}
              </p>
            )}
            {!ready && (
              <p className="-mt-3 text-xs text-muted-foreground">
                {treeCount === 0
                  ? tr("Add at least one tree to build the twin.")
                  : tr("Fix the marked entries to build the twin.")}
              </p>
            )}
          </Card>
        </aside>
      </section>

      <div ref={twinRef} className="scroll-mt-24">
        {built !== null && twin !== null && (
          <div className="mt-10 space-y-4">
            <h2 className="text-2xl font-bold tracking-tight">{tr("Your plot in 3D")}</h2>
            <TwinWorkspace
              key={built.version}
              userMade
              plot={twin.plot}
              trees={twin.trees}
              saplings={twin.saplings}
              context={context[built.site] ?? NONE}
              estimate={twin.estimate}
              source={source}
            />
          </div>
        )}
      </div>
    </>
  );
}
