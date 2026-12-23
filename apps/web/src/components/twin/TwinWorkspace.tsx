"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bird,
  Box,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  CircleCheck,
  Crosshair,
  FileDown,
  Footprints,
  ImageDown,
  Maximize,
  Minimize,
  Mountain,
  Palette,
  PersonStanding,
  Plane,
  Play,
  Square,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Tag,
  TriangleAlert,
  Trees,
  Volume2,
  VolumeX,
  Fence,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { BasisBadge, Split } from "@/components/site/bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { treeBiomass, EQUATIONS } from "@/lib/biomass";
import { localName } from "@/lib/local-names";
import type { SoilProfile as SoilData } from "@/lib/soil";
import type { StandHistory } from "@/lib/stand-history";
import type { StemRecord } from "@/lib/trees";
import { HEIGHT_SCALE, MIN_DRAWN_DIAMETER, recordText, stemRecordsCsv } from "@/lib/twin/evidence";
import { evidenceImage, save } from "@/lib/twin/evidence-image";
import { BLOCK_SOIL_CM, strataOf } from "@/lib/twin/ground-block";
import { type RoundStop, surveyRound, whereText } from "@/lib/twin/field-walk";
import { SURVEY_METHOD, flagged, methodLines, stemChecks } from "@/lib/stem-inspection";
import { StemDiagram } from "./StemDiagram";
import { BELOW_GROUND_EXAGGERATION } from "@/lib/cross-section";
import { cn } from "@/lib/utils";
import type { FrameState, Layer, Picked, Twin, TwinTree, View } from "@/lib/twin/scene";
import { lookOf } from "@/lib/twin/look";
import type { Placement } from "@/lib/twin/placement";
import { MAP_SOURCES, hasSiteMap, sceneDates } from "@/lib/twin/site-map";
import { mappedSettingOf, settingOf } from "./setting";
import { storyOf, type Tongue } from "./story";
import { BiomassPanel } from "./BiomassPanel";
import { CrossSection } from "./CrossSection";
import { SoilProfile } from "./SoilProfile";
import { TimelinePanel } from "./TimelinePanel";
import { useNarrator } from "./useNarrator";
import { useLocale, useTr } from "@/components/i18n/tr-provider";
import type { Tr } from "@/lib/messages/workspace";

export interface PlotFacts {
  readonly id: string;
  readonly site: string;
  readonly position: string | null;
  /** Where the plot lies, as [longitude, latitude]; the twin reads its surroundings from there. */
  readonly location: readonly [number, number] | null;
  readonly ageYears: number | null;
  readonly surveyedAt: string | null;
  readonly structureIndex: number;
}

export interface Estimate {
  readonly point: number;
  readonly lower: number;
  readonly haircut: number;
}

export interface Source {
  readonly title: string;
  readonly attribution: string;
  readonly licence: string;
  readonly url: string;
  /** Version of the published data set the records come from. */
  readonly version?: string;
}

/** A measured stem, with where it is in the published sheet when that is known. */
type StemTree = TwinTree & { readonly record?: StemRecord };

/** What the Layers card switches: the scene's layers and the ground block. */
type Shown = Layer | "block";

/** Layers that are decoration or not of this plot, and so off in the evidence view. */
const OFF_IN_EVIDENCE: ReadonlySet<Shown> = new Set([
  "surroundings",
  "context",
  "biomass",
  "block",
]);

interface Props {
  readonly plot: PlotFacts;
  readonly trees: readonly StemTree[];
  readonly saplings: readonly StemTree[];
  readonly context: readonly TwinTree[];
  readonly estimate: Estimate | null;
  readonly source: Source;
  /** A plot the visitor entered themselves: figures are labelled as entered and indicative. */
  readonly userMade?: boolean;
  /** The plot's soil cores; left out for plots without published soil files. */
  readonly soil?: SoilData | null;
  /** The plot against its region's age curves; null for the reference plots, which have no age. */
  readonly history?: StandHistory | null;
  /** Open in the evidence view, as links from the audit report do. */
  readonly startInEvidence?: boolean;
}

/** Full screen as Safari names it, where the standard calls are missing. */
type WebkitDocument = Document & {
  readonly webkitFullscreenElement?: Element | null;
  readonly webkitExitFullscreen?: () => void;
};
type WebkitElement = HTMLDivElement & { readonly webkitRequestFullscreen?: () => void };

const VIEWS: readonly { view: View; label: string; icon: LucideIcon; caption: string }[] = [
  { view: "aerial", label: "Aerial", icon: Plane, caption: "Drone height, whole plot" },
  { view: "ground", label: "Ground", icon: PersonStanding, caption: "Eye height at the rope" },
  { view: "top", label: "Top", icon: ScanLine, caption: "Straight down, north up" },
  { view: "walk", label: "Walk", icon: Footprints, caption: "WASD or arrows, drag to look" },
  { view: "fly", label: "Fly", icon: Bird, caption: "Anywhere; E up, Q down" },
];

// How the mouse and fingers move the camera in each view.
const ORBIT =
  "Click a tree to read its record. Drag to turn, right-drag or two fingers to move about, scroll or pinch to zoom.";
const HINTS: Record<View, string> = {
  aerial: ORBIT,
  ground: ORBIT,
  top: "Click a tree to read its record. Drag to move over the forest, right-drag to turn, scroll or pinch to zoom.",
  walk: "Click a tree to read its record. WASD, the arrows or the pad to walk, drag to look round.",
  fly: "Click a tree to read its record. WASD, the arrows or the pad to fly, E up, Q down, drag to look round.",
};

// On-screen pad for touch screens, laid out as a cross in a three-column grid.
const PAD = [
  {
    label: "Move forward",
    icon: ArrowUp,
    press: { forward: 1 },
    release: { forward: 0 },
    cell: "col-start-2",
  },
  {
    label: "Move left",
    icon: ArrowLeft,
    press: { right: -1 },
    release: { right: 0 },
    cell: "col-start-1",
  },
  {
    label: "Move back",
    icon: ArrowDown,
    press: { forward: -1 },
    release: { forward: 0 },
    cell: "col-start-2",
  },
  {
    label: "Move right",
    icon: ArrowRight,
    press: { right: 1 },
    release: { right: 0 },
    cell: "col-start-3",
  },
] as const;

const LAYERS: readonly { layer: Shown; label: string; icon: LucideIcon; start: boolean }[] = [
  { layer: "boundary", label: "Plot boundary", icon: Fence, start: true },
  { layer: "labels", label: "Tree labels", icon: Tag, start: true },
  { layer: "biomass", label: "Biomass carbon colour", icon: Palette, start: false },
  { layer: "context", label: "Trees from other plots", icon: Trees, start: true },
  { layer: "surroundings", label: "Drawn surroundings", icon: Mountain, start: true },
  { layer: "block", label: "Ground block", icon: Box, start: false },
];

const STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200];
const whole = (v: number): string => Math.round(v).toLocaleString("en");
const structureOf = (t: TwinTree): number => t.dbh * t.dbh * t.height;
const carbonOf = (t: TwinTree): number => treeBiomass(t).carbon;
const shortName = (p: Picked, tr: Tr): string =>
  p.kind === "context"
    ? tr("Other plot")
    : `${p.kind === "tree" ? "T" : "S"}${String(p.index + 1)}`;

export function TwinWorkspace({
  plot,
  trees,
  saplings,
  context,
  estimate,
  source,
  userMade = false,
  startInEvidence = false,
  soil,
  history,
}: Props) {
  const tr = useTr();
  // Read through a ref so switching language relabels new tags without rebuilding the scene.
  const sayRef = useRef(tr);
  useEffect(() => {
    sayRef.current = tr;
  }, [tr]);
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  // Stable across renders while the coordinates stay the same, so the scene is not rebuilt.
  const lon = plot.location?.[0] ?? null;
  const lat = plot.location?.[1] ?? null;
  const location = useMemo(
    (): readonly [number, number] | null => (lon === null || lat === null ? null : [lon, lat]),
    [lon, lat],
  );
  // Set once the scene stands on the site map, so the notes below say what is actually shown.
  const [mapped, setMapped] = useState(false);
  // Where on the map the plot is shown, when its tidal position moved it off its GPS point.
  const [placement, setPlacement] = useState<Placement | null>(null);
  const siteNote = lookOf(plot.site).note;
  const twin = useRef<Twin | null>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const scaleBar = useRef<HTMLDivElement>(null);
  const scaleText = useRef<HTMLSpanElement>(null);
  const footWhere = useRef<HTMLParagraphElement>(null);
  const footAway = useRef<HTMLSpanElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [view, setView] = useState<View>("aerial");
  const [evidence, setEvidence] = useState(startInEvidence);
  const [saving, setSaving] = useState(false);
  const [hover, setHover] = useState<Picked | null>(null);
  const [selected, setSelected] = useState<Picked | null>(null);
  const [native, setNative] = useState(false);
  // iPhone Safari cannot put a page element into full screen, only a video. There the scene
  // fills the window above the page instead.
  const [filling, setFilling] = useState(false);
  const full = native || filling;
  const [layers, setLayers] = useState<Record<Shown, boolean>>(
    () =>
      Object.fromEntries(LAYERS.map((l) => [l.layer, l.start])) as unknown as Record<
        Shown,
        boolean
      >,
  );
  const strata = useMemo(() => strataOf(soil), [soil]);
  // The field walk's survey round: the plants in record order, and the one the visitor is at.
  const round = useMemo(
    () => surveyRound(trees.length, saplings.length),
    [trees.length, saplings.length],
  );
  const [stop, setStop] = useState(0);
  /** Off in the scene whatever its switch says: in the evidence view, or under the block. */
  const forcedOff = (layer: Shown): boolean =>
    (evidence && OFF_IN_EVIDENCE.has(layer)) || (layer === "surroundings" && layers.block);

  // Written straight to the DOM: this runs every frame and must not re-render the page.
  const onFrame = useCallback((state: FrameState) => {
    if (needle.current !== null)
      needle.current.style.transform = `rotate(${String(state.north)}rad)`;
    const metres =
      [...STEPS].reverse().find((s) => s / state.metresPerPixel <= 110) ?? STEPS[0] ?? 1;
    if (scaleBar.current !== null) {
      scaleBar.current.style.width = `${String(Math.round(metres / state.metresPerPixel))}px`;
    }
    if (scaleText.current !== null) {
      const text = sayRef.current("{height} m", { height: metres });
      if (scaleText.current.textContent !== text) scaleText.current.textContent = text;
    }
    const where =
      state.onFoot === null ? "" : whereText(state.onFoot.fromCentre, state.onFoot.rope);
    if (footWhere.current !== null && footWhere.current.textContent !== where) {
      footWhere.current.textContent = where;
    }
    const away =
      state.onFoot?.toSelected == null
        ? ""
        : tr("{v} m to the bark", { v: state.onFoot.toSelected.toFixed(1) });
    if (footAway.current !== null && footAway.current.textContent !== away) {
      footAway.current.textContent = away;
    }
    const tag = tagRef.current;
    if (tag !== null) {
      if (state.tag === null) {
        tag.style.visibility = "hidden";
      } else {
        tag.style.visibility = "visible";
        tag.style.transform = `translate(${String(state.tag.x)}px, ${String(state.tag.y)}px)`;
      }
    }
  }, []);

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    const life = { cancelled: false };
    setStatus("loading");
    setSelected(null);
    setChapter(null);
    setView("aerial");

    const light =
      window.matchMedia("(pointer: coarse)").matches || navigator.hardwareConcurrency <= 4;
    // Three.js and the photographed textures load only on this page, after the rest of it.
    Promise.all([
      import("@/lib/twin/scene"),
      import("@/lib/twin/assets"),
      import("@/lib/twin/site-map"),
      import("@/lib/twin/placement"),
    ])
      .then(async ([{ createTwin }, { loadAssets }, { loadSiteMap }, { placeByPosition }]) => {
        // Without its map the plot still shows, on ground drawn from its tidal position.
        const [assets, map] = await Promise.all([
          loadAssets(),
          location === null || !hasSiteMap(plot.site)
            ? null
            : loadSiteMap(plot.site).catch(() => null),
        ]);
        if (life.cancelled) return;
        setMapped(map !== null);
        // A seaside plot is shown beside open water, a middle plot deep in the forest and a
        // landward plot at its inland edge, nearest the GPS point that fits.
        const placed =
          map === null || location === null ? null : placeByPosition(map, location, plot.position);
        setPlacement(placed);
        twin.current = createTwin(element, {
          plotId: plot.id,
          site: plot.site,
          trees,
          saplings,
          context,
          position: plot.position,
          map,
          location: placed?.location ?? location,
          onHover: setHover,
          onSelect: setSelected,
          onFrame,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          light,
          assets,
          say: (english, values) => sayRef.current(english, values),
        });
        setStatus("ready");
      })
      .catch(() => {
        if (!life.cancelled) setStatus("failed");
      });

    return () => {
      life.cancelled = true;
      twin.current?.dispose();
      twin.current = null;
    };
  }, [plot.id, plot.site, plot.position, location, trees, saplings, context, onFrame]);

  useEffect(() => {
    if (status !== "ready") return;
    for (const { layer } of LAYERS) {
      if (layer === "block") twin.current?.setBlock(layers.block, strata);
      else twin.current?.setLayer(layer, layers[layer]);
    }
  }, [layers, strata, status]);

  useEffect(() => {
    if (status !== "ready") return;
    twin.current?.setEvidence(evidence);
  }, [evidence, status]);

  useEffect(() => {
    const change = (): void => {
      const doc = document as WebkitDocument;
      const shown = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      setNative(shown !== null && shown === frame.current);
    };
    document.addEventListener("fullscreenchange", change);
    document.addEventListener("webkitfullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      document.removeEventListener("webkitfullscreenchange", change);
    };
  }, []);

  useEffect(() => {
    if (!filling) return;
    // The page behind stays still while the scene fills the window; Escape leaves.
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setFilling(false);
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", key);
    };
  }, [filling]);

  const ready = status === "ready";

  // The plot story: a sequence of camera shots with captions drawn from this plot's records.
  const chapters = useMemo(
    () =>
      storyOf({
        site: plot.site,
        position: plot.position,
        ageYears: plot.ageYears,
        surveyedAt: plot.surveyedAt,
        structureIndex: plot.structureIndex,
        trees,
        saplings,
        estimate,
        userMade,
      }),
    [plot, trees, saplings, estimate, userMade],
  );
  const [chapter, setChapter] = useState<number | null>(null);
  const playing = chapter !== null;
  const labelsOn = layers.labels;
  const narrator = useNarrator();
  const [lang, setLang] = useState<Tongue>(useLocale());
  const [voiceOn, setVoiceOn] = useState(true);
  const canSpeak = narrator.voices[lang];
  // Read when each chapter starts, so muting mid-story does not restart the shot.
  const speaking = useRef(false);
  useEffect(() => {
    speaking.current = voiceOn && canSpeak;
  }, [voiceOn, canSpeak]);
  // Chapters stretch to fit the spoken line; fixed for the whole run when the story starts.
  const [voiced, setVoiced] = useState(false);
  const timed = useMemo(
    () =>
      chapters.map((c) => {
        if (!voiced) return c;
        const words = c[lang].say.split(/\s+/).length;
        const need = Math.ceil(words / (lang === "en" ? 2.4 : 1.9) + 1.5);
        return { ...c, seconds: Math.max(c.seconds, need) };
      }),
    [chapters, voiced, lang],
  );
  const endStory = useCallback(() => {
    // Hushed first: its callback may try to move on, and the null below must win.
    narrator.hush();
    setChapter(null);
    twin.current?.setCinema(false);
    twin.current?.setLayer("labels", labelsOn);
  }, [labelsOn, narrator]);
  const startStory = (): void => {
    if (speaking.current) narrator.unlock();
    twin.current?.setCinema(true);
    twin.current?.setLayer("labels", false);
    setVoiced(speaking.current);
    setChapter(0);
  };
  const toggleVoice = (): void => {
    if (voiceOn) narrator.hush();
    else narrator.unlock();
    setVoiceOn(!voiceOn);
  };
  useEffect(() => {
    if (chapter === null) return;
    const c = timed[chapter];
    if (c === undefined) return;
    twin.current?.shoot(c.shot, c.seconds);
    // The next chapter starts once the shot has run and the line has been read.
    let live = true;
    let timeUp = false;
    let said = !speaking.current;
    const next = (): void => {
      if (!live) return;
      live = false;
      if (chapter + 1 < timed.length) setChapter(chapter + 1);
      else endStory();
    };
    const check = (): void => {
      if (timeUp && said) next();
    };
    if (!said) {
      narrator.speak(c[lang].say, lang, () => {
        said = true;
        check();
      });
    }
    const id = window.setTimeout(() => {
      timeUp = true;
      check();
    }, c.seconds * 1000);
    // A voice that never reports its end must not stall the story.
    const cap = window.setTimeout(next, (c.seconds + 12) * 1000);
    return () => {
      live = false;
      window.clearTimeout(id);
      window.clearTimeout(cap);
    };
  }, [chapter, timed, lang, endStory, narrator]);
  useEffect(() => {
    if (!playing) return;
    const key = (e: KeyboardEvent): void => {
      if (e.key === "Escape") endStory();
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
    };
  }, [playing, endStory]);
  const current = chapter === null ? undefined : timed[chapter]?.[lang];
  const go = (v: View): void => {
    setView(v);
    twin.current?.view(v);
  };
  // A plant picked in the scene or the table becomes the current stop of the round.
  const atStop = (() => {
    if (selected === null || selected.kind === "context") return Math.min(stop, round.length - 1);
    const i = round.findIndex((r) => r.kind === selected.kind && r.index === selected.index);
    return i >= 0 ? i : Math.min(stop, round.length - 1);
  })();
  const walkTo = (i: number): void => {
    const next = round[i];
    if (next === undefined) return;
    setStop(i);
    twin.current?.locate(next.kind, next.index);
  };
  const locate = (kind: "tree" | "sapling", index: number): void => {
    twin.current?.locate(kind, index);
    frame.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const toggleFull = (): void => {
    const doc = document as WebkitDocument;
    if (filling) {
      setFilling(false);
      return;
    }
    if ((document.fullscreenElement ?? doc.webkitFullscreenElement ?? null) !== null) {
      if (typeof document.exitFullscreen === "function") void document.exitFullscreen();
      else doc.webkitExitFullscreen?.();
      return;
    }
    const element: WebkitElement | null = frame.current;
    if (element === null) return;
    if (typeof element.requestFullscreen === "function") {
      element.requestFullscreen().catch(() => {
        setFilling(true);
      });
    } else if (typeof element.webkitRequestFullscreen === "function") {
      element.webkitRequestFullscreen();
      // The old call gives no answer when it is refused, so fill the window if nothing happened.
      window.setTimeout(() => {
        if ((doc.webkitFullscreenElement ?? null) === null) setFilling(true);
      }, 500);
    } else {
      setFilling(true);
    }
  };

  const own = [...trees, ...saplings];
  const largest = Math.max(...own.map(carbonOf), Number.MIN_VALUE);
  const tallest = Math.max(...own.map((t) => t.height), 0);
  const flaggedCount =
    trees.filter((t) => flagged("tree", t)).length +
    saplings.filter((t) => flagged("sapling", t)).length;
  const files = [trees[0]?.record?.file, saplings[0]?.record?.file].filter(
    (f): f is string => f !== undefined,
  );
  const measured = userMade ? "Entered" : "Measured";
  const saveImage = (): void => {
    const shot = twin.current?.capture();
    if (shot === undefined) return;
    setSaving(true);
    evidenceImage(
      shot,
      [
        tr("Plot {id}, {site}: evidence view of the plot twin", { id: plot.id, site: plot.site }),
        tr(
          "{measured}{v}: species, diameter at breast height and height of {length} trees and {length2} saplings.",
          {
            measured: tr(measured),
            v:
              plot.surveyedAt === null || userMade
                ? ""
                : tr(" in the survey of {date}", { date: plot.surveyedAt }),
            length: String(trees.length),
            length2: String(saplings.length),
          },
        ),
        tr(
          "Drawn: stem positions and the plot outline. Stems under {v} cm across are drawn {v2} cm wide.",
          { v: String(MIN_DRAWN_DIAMETER * 100), v2: String(MIN_DRAWN_DIAMETER * 100) },
        ),
        userMade
          ? "Source: entered on this device; not a field survey."
          : tr("Source: {title}, {url}{v}.", {
              title: source.title,
              url: source.url,
              v: files.length > 0 ? `; rows of ${files.join(" and ")}` : "",
            }),
        tr("Saved {v}.", { v: new Date().toISOString().slice(0, 10) }),
      ],
      tallest,
    )
      .then((blob) => {
        if (blob !== null) save(blob, `evidence-${plot.id}.png`);
      })
      .catch(() => undefined)
      .finally(() => {
        setSaving(false);
      });
  };
  const saveRecords = (): void => {
    const csv = stemRecordsCsv(plot.id, trees, saplings, source);
    save(new Blob([csv], { type: "text/csv;charset=utf-8" }), `records-${plot.id}.csv`);
  };
  const species = new Map<string, number>();
  for (const t of own) species.set(t.species, (species.get(t.species) ?? 0) + 1);
  const ranked = [...species].sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)_21rem]">
        {/* Views and layers */}
        <aside className="order-2 space-y-6 lg:order-1">
          <Card className="gap-2 p-4">
            <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {tr("View")}
            </h2>
            <ul className="space-y-1">
              {VIEWS.map(({ view: v, label, icon: Icon, caption }) => (
                <li key={v}>
                  <button
                    type="button"
                    disabled={!ready}
                    aria-pressed={view === v}
                    onClick={() => {
                      go(v);
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors disabled:opacity-50",
                      view === v
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>
                      <span className="block font-medium">{tr(label)}</span>
                      <span
                        className={cn(
                          "block text-xs",
                          view === v ? "text-primary-foreground/75" : "text-muted-foreground",
                        )}
                      >
                        {tr(caption)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="gap-2 p-4">
            <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {tr("Evidence")}
            </h2>
            <button
              type="button"
              role="switch"
              aria-checked={evidence}
              disabled={!ready}
              onClick={() => {
                setEvidence((on) => !on);
              }}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="flex-1">{tr("Evidence view")}</span>
              <span
                aria-hidden
                className={cn(
                  "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                  evidence ? "bg-primary" : "bg-muted-foreground/30",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
                    evidence ? "left-4.5" : "left-0.5",
                  )}
                />
              </span>
            </button>
            {evidence && (
              <div className="space-y-2 px-1">
                <div
                  className="h-2.5 rounded-full"
                  style={{ background: `linear-gradient(90deg, ${HEIGHT_SCALE.join(", ")})` }}
                />
                <p className="flex justify-between text-xs text-muted-foreground">
                  <span>{tr("{height} m", { height: 0 })}</span>
                  <span>{tr("{tallest} m, tallest stem", { tallest: tallest.toFixed(1) })}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {tr(
                    userMade
                      ? "Only this plot's stems, each from the ground to its entered height and as wide as its diameter (at least {min} cm, so saplings show), coloured by height, on a 1 m grid with a height staff beside the plot. Crowns, ground, water and the setting are off."
                      : "Only this plot's stems, each from the ground to its measured height and as wide as its diameter (at least {min} cm, so saplings show), coloured by height, on a 1 m grid with a height staff beside the plot. Crowns, ground, water and the setting are off.",
                    { min: MIN_DRAWN_DIAMETER * 100 },
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <BasisBadge basis={userMade ? "Entered" : "Measured"} />{" "}
                  {tr("species, diameter, height")} <BasisBadge basis="Drawn" />{" "}
                  {tr("positions, plot outline")}
                </div>
              </div>
            )}
            <div className="grid gap-2 px-1 pt-1">
              {evidence && (
                <Button variant="outline" size="sm" disabled={!ready || saving} onClick={saveImage}>
                  <ImageDown /> {saving ? tr("Saving the view") : tr("Save the view as an image")}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={saveRecords}>
                <FileDown /> {tr("Records with sources (CSV)")}
              </Button>
            </div>
          </Card>

          <Card className="gap-2 p-4">
            <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {tr("Layers")}
            </h2>
            <ul className="space-y-1">
              {LAYERS.filter((l) => l.layer !== "context" || context.length > 0).map(
                ({ layer, label, icon: Icon }) => {
                  // Shown as it is in the scene.
                  const on = layers[layer] && !forcedOff(layer);
                  return (
                    <li key={layer}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        disabled={!ready || forcedOff(layer)}
                        onClick={() => {
                          setLayers((s) => ({ ...s, [layer]: !s[layer] }));
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted disabled:opacity-50"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="flex-1">{tr(label)}</span>
                        <span
                          aria-hidden
                          className={cn(
                            "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                            on ? "bg-primary" : "bg-muted-foreground/30",
                          )}
                        >
                          <span
                            className={cn(
                              "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
                              on ? "left-4.5" : "left-0.5",
                            )}
                          />
                        </span>
                      </button>
                    </li>
                  );
                },
              )}
            </ul>
            {evidence && (
              <p className="px-1 text-xs text-muted-foreground">
                {tr(
                  "The setting, trees from other plots, the biomass colour and the ground block are off in the evidence view.",
                )}
              </p>
            )}
            {layers.block && !evidence && (
              <div className="space-y-1.5 px-1 pt-2 text-xs text-muted-foreground">
                {strata.length > 0 ? (
                  <p>
                    {tr("The walls show this plot's soil core to")} {BLOCK_SOIL_CM / 100}{" "}
                    {tr("m, drawn")}{" "}
                    {tr(
                      "{BELOW_GROUND_E} times deeper than it is. Each layer is shaded by its measured bulk density on the scale of the soil column; hatched layers have no kept sample. Layers are under Soil layers below.",
                      { BELOW_GROUND_E: BELOW_GROUND_EXAGGERATION },
                    )}
                  </p>
                ) : (
                  <p>
                    {userMade ? tr("A plot you build has") : tr("This plot has")}{" "}
                    {tr("no soil core in the published files, so the walls are plain and hatched,")}{" "}
                    {BLOCK_SOIL_CM / 100}{" "}
                    {tr("m drawn {BELOW_GROUND_E} times deeper.", {
                      BELOW_GROUND_E: BELOW_GROUND_EXAGGERATION,
                    })}
                  </p>
                )}
                <p>
                  {tr(
                    "The ground surface and the water are drawn, as everywhere in the twin. The surroundings, and trees from other plots that reach over the edge, are off while the block is on.",
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {strata.length > 0 && <BasisBadge basis="Measured" />}
                  {strata.length > 0 && "bulk density"}
                  <BasisBadge basis="Drawn" /> {tr("ground, water, block edges")}
                </div>
              </div>
            )}
            {layers.biomass && !evidence && (
              <div className="space-y-1 px-1 pt-2">
                <div
                  className="h-2.5 rounded-full"
                  style={{
                    background:
                      "linear-gradient(90deg, #440154, #3b528b, #21918c, #5ec962, #fde725)",
                  }}
                />
                <p className="flex justify-between text-xs text-muted-foreground">
                  <span>{tr("0 kg C")}</span>
                  <span>{tr("{largest} kg C, largest in plot", { largest: whole(largest) })}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {tr(
                    "Crowns coloured by the estimated biomass carbon of each stem, above and below ground, with the equations of the source paper. Method and limits under Biomass and carbon.",
                  )}
                </p>
              </div>
            )}
          </Card>
        </aside>

        {/* The scene */}
        <section
          className="order-1 lg:order-2"
          aria-label={tr("3D view of plot {id}", { id: plot.id })}
        >
          <div
            ref={frame}
            className={cn(
              "relative overflow-hidden rounded-xl border shadow-sm",
              evidence ? "bg-[#1b211e]" : "bg-[#9aa3a8]",
              filling
                ? "fixed inset-0 z-[100] h-[100dvh] rounded-none border-0"
                : native
                  ? "h-screen rounded-none border-0"
                  : "h-[62vh] min-h-[420px] lg:h-[70vh]",
            )}
          >
            <div
              ref={host}
              className="absolute inset-0 [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:outline-none"
              role="img"
              aria-label={tr("Three-dimensional view of the {length} measured trees of plot {id}", {
                length: String(trees.length),
                id: plot.id,
              })}
            />

            {status !== "ready" && (
              <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white">
                {status === "loading"
                  ? tr("Building the plot")
                  : tr(
                      "The 3D view could not start in this browser. The records below hold the same data.",
                    )}
              </p>
            )}

            <div className={cn("contents", playing && "hidden")}>
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2">
                <Badge className="bg-primary/90 text-primary-foreground backdrop-blur">
                  {tr("3D digital twin")}
                </Badge>
                <Badge
                  variant="outline"
                  className="border-white/40 bg-black/45 text-white backdrop-blur"
                >
                  {evidence ? tr("Evidence view") : tr("Illustrative scene")}
                </Badge>
              </div>

              <div className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-lg border bg-background/95 shadow-sm backdrop-blur">
                {(
                  [
                    [tr("Zoom in"), ZoomIn, () => twin.current?.zoom(0.7)],
                    [tr("Zoom out"), ZoomOut, () => twin.current?.zoom(1.4)],
                    [
                      tr("Reset view"),
                      RotateCcw,
                      () => {
                        go(view);
                      },
                    ],
                    [
                      full ? tr("Leave full screen") : tr("Full screen"),
                      full ? Minimize : Maximize,
                      toggleFull,
                    ],
                  ] as const
                ).map(([label, Icon, action]) => (
                  <button
                    key={label}
                    type="button"
                    title={label}
                    aria-label={label}
                    disabled={!ready}
                    onClick={() => {
                      action();
                    }}
                    className="grid h-9 w-9 place-items-center border-b last:border-b-0 hover:bg-muted disabled:opacity-50"
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            {/* Tag over the selected plant, moved by the scene each frame. */}
            <div
              ref={tagRef}
              className="pointer-events-none absolute top-0 left-0"
              style={{ visibility: "hidden" }}
            >
              {selected !== null && (
                <div className="-translate-x-1/2 -translate-y-full pb-3">
                  <div className="rounded-lg border bg-background/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                    <p className="font-semibold">
                      <span className="mr-1.5 rounded bg-primary px-1.5 py-0.5 text-primary-foreground">
                        {shortName(selected, tr)}
                      </span>
                      <i>{selected.tree.species}</i>
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      {tr("Diameter {dbh} cm, height {height} m", {
                        dbh: selected.tree.dbh,
                        height: selected.tree.height,
                      })}
                    </p>
                  </div>
                  <div className="mx-auto h-3 w-px bg-white" />
                  <div className="mx-auto -mt-px h-2 w-2 rounded-full bg-[#c8f04a] ring-2 ring-white" />
                </div>
              )}
            </div>

            <div className={cn("contents", playing && "hidden")}>
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 overflow-hidden rounded-lg border bg-background/95 text-xs shadow-sm backdrop-blur sm:text-sm">
                {VIEWS.map(({ view: v, label }) => (
                  <button
                    key={v}
                    type="button"
                    disabled={!ready}
                    aria-pressed={view === v}
                    onClick={() => {
                      go(v);
                    }}
                    className={cn(
                      "px-2 py-1.5 disabled:opacity-50 sm:px-3",
                      view === v ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                    )}
                  >
                    {tr(label)}
                  </button>
                ))}
              </div>

              <div className="pointer-events-none absolute bottom-14 left-3 hidden rounded-md bg-black/45 px-2 py-1 text-white backdrop-blur sm:block [@media(pointer:coarse)]:hidden">
                <div
                  ref={scaleBar}
                  className="h-1.5 border-x-2 border-b-2 border-white"
                  style={{ width: 80 }}
                />
                <span ref={scaleText} className="text-xs">
                  10 m
                </span>
              </div>

              <div
                className="pointer-events-none absolute right-3 bottom-3 grid h-12 w-12 place-items-center rounded-full border bg-background/95 shadow-sm backdrop-blur"
                title={tr("North of the drawn scene. The seaward side is drawn to the south.")}
              >
                <div ref={needle} className="relative h-9 w-9">
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 text-[0.85rem] leading-none font-bold text-red-600">
                    N
                  </span>
                  <span className="absolute top-3 left-1/2 h-3 w-1 -translate-x-1/2 rounded-full bg-red-600" />
                  <span className="absolute top-6 left-1/2 h-3 w-1 -translate-x-1/2 rounded-full bg-muted-foreground/50" />
                </div>
              </div>
            </div>

            {ready && !playing && !evidence && (
              <div className="absolute top-14 left-3 flex flex-col items-start gap-1 sm:top-3 sm:left-1/2 sm:-translate-x-1/2 sm:items-center">
                <div className="flex items-center gap-1 rounded-full bg-black/55 p-1 text-white shadow-lg backdrop-blur">
                  <button
                    type="button"
                    onClick={startStory}
                    className="flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap transition hover:bg-white/15"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {lang === "bn" ? "প্লটের গল্প চালু করুন" : tr("Play the plot story")}
                  </button>
                  <span className="h-5 w-px bg-white/25" />
                  <div role="group" aria-label={tr("Story language")} className="flex">
                    {(
                      [
                        ["en", "EN", "English"],
                        ["bn", "বাংলা", "Bangla"],
                      ] as const
                    ).map(([code, label, name]) => (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={lang === code}
                        aria-label={tr("{label}, tell the story in {name}", { label, name })}
                        lang={code}
                        onClick={() => {
                          setLang(code);
                        }}
                        className={cn(
                          "rounded-full px-2.5 py-1 text-xs transition",
                          lang === code ? "bg-white text-black" : "hover:bg-white/15",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {(narrator.voices.en || narrator.voices.bn) && (
                    <button
                      type="button"
                      aria-pressed={voiceOn}
                      aria-label={
                        voiceOn ? tr("Narration on. Turn it off") : tr("Narration off. Turn it on")
                      }
                      title={voiceOn ? tr("Narration on") : tr("Narration off")}
                      onClick={toggleVoice}
                      className="grid h-7 w-7 place-items-center rounded-full transition hover:bg-white/15"
                    >
                      {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                    </button>
                  )}
                </div>
                {voiceOn && !canSpeak && (
                  <p className="rounded-full bg-black/55 px-3 py-0.5 text-[0.9rem] text-white/85 backdrop-blur">
                    {lang === "bn"
                      ? "এই ডিভাইসে বাংলা কণ্ঠ নেই, তাই শুধু লেখা দেখাবে"
                      : tr("This device has no English voice, so captions only")}
                  </p>
                )}
              </div>
            )}

            {view === "walk" && !playing && round.length > 0 && (
              <SurveyRound
                round={round}
                at={atStop}
                trees={trees}
                saplings={saplings}
                userMade={userMade}
                onWalk={walkTo}
                whereRef={footWhere}
                awayRef={footAway}
              />
            )}
            {(view === "walk" || view === "fly") && !playing && (
              <>
                <p className="pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-center text-xs whitespace-nowrap text-white backdrop-blur [@media(pointer:coarse)]:hidden">
                  {view === "walk"
                    ? tr("W A S D or arrow keys to walk, drag to look, Shift to run")
                    : tr("W A S D to fly, E or Space up, Q down, drag to look, Shift for speed")}
                </p>
                <div className="absolute bottom-16 left-3 hidden grid-cols-3 gap-1 [@media(pointer:coarse)]:grid">
                  {PAD.map(({ label, icon: Icon, press, release, cell }) => (
                    <button
                      key={label}
                      type="button"
                      aria-label={tr(label)}
                      className={cn(
                        "grid h-11 w-11 touch-none place-items-center rounded-full bg-black/45 text-white backdrop-blur active:bg-black/70",
                        cell,
                      )}
                      onPointerDown={() => twin.current?.drive(press)}
                      onPointerUp={() => twin.current?.drive(release)}
                      onPointerLeave={() => twin.current?.drive(release)}
                      onPointerCancel={() => twin.current?.drive(release)}
                    >
                      <Icon className="h-5 w-5" />
                    </button>
                  ))}
                </div>
                {view === "fly" && (
                  <div className="absolute right-3 bottom-20 hidden flex-col gap-1 [@media(pointer:coarse)]:flex">
                    {(
                      [
                        [tr("Fly up"), ChevronsUp, 1],
                        [tr("Fly down"), ChevronsDown, -1],
                      ] as const
                    ).map(([label, Icon, dir]) => (
                      <button
                        key={label}
                        type="button"
                        aria-label={label}
                        className="grid h-11 w-11 touch-none place-items-center rounded-full bg-black/45 text-white backdrop-blur active:bg-black/70"
                        onPointerDown={() => twin.current?.drive({ up: dir })}
                        onPointerUp={() => twin.current?.drive({ up: 0 })}
                        onPointerLeave={() => twin.current?.drive({ up: 0 })}
                        onPointerCancel={() => twin.current?.drive({ up: 0 })}
                      >
                        <Icon className="h-5 w-5" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Film bars and captions while the story plays. */}
            <div
              aria-hidden={!playing}
              className={cn(
                "pointer-events-none absolute inset-x-0 top-0 h-[9%] bg-black transition-transform duration-1000",
                playing ? "translate-y-0" : "-translate-y-full",
              )}
            />
            <div
              className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0 h-[9%] bg-black transition-transform duration-1000",
                playing ? "translate-y-0" : "translate-y-full",
              )}
            />
            {playing && current !== undefined && (
              <>
                <div className="absolute top-[2.5%] right-3 left-3 flex items-center justify-between gap-3">
                  <div className="flex flex-1 gap-1">
                    {timed.map((c, i) => (
                      <span
                        key={c.en.title}
                        className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/25"
                      >
                        <span
                          className={cn(
                            "block h-full bg-white",
                            i < chapter ? "w-full" : i > chapter ? "w-0" : "",
                          )}
                          style={
                            i === chapter
                              ? {
                                  animation: `story-fill ${String(c.seconds)}s linear forwards`,
                                }
                              : undefined
                          }
                        />
                      </span>
                    ))}
                  </div>
                  {canSpeak && (
                    <button
                      type="button"
                      aria-pressed={voiceOn}
                      aria-label={voiceOn ? tr("Mute the narration") : tr("Turn the narration on")}
                      onClick={toggleVoice}
                      className="grid h-6 w-6 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
                    >
                      {voiceOn ? (
                        <Volume2 className="h-3.5 w-3.5" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={endStory}
                    className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs text-white hover:bg-white/25"
                  >
                    <Square className="h-3 w-3 fill-current" />{" "}
                    {lang === "bn" ? "থামুন" : tr("Stop")}
                  </button>
                </div>
                <div
                  key={chapter}
                  aria-live="polite"
                  className="pointer-events-none absolute inset-x-0 bottom-[11%] flex justify-center px-4"
                >
                  <div className="animate-in fade-in slide-in-from-bottom-3 max-w-2xl rounded-xl bg-black/50 px-5 py-3 text-center text-white backdrop-blur-sm duration-1000">
                    <p
                      lang={lang}
                      className={cn(
                        "text-xs font-semibold text-[#c8f04a]",
                        lang === "en" && "tracking-[0.2em] uppercase",
                      )}
                    >
                      {current.title}
                    </p>
                    <p lang={lang} className="mt-1 text-base leading-snug sm:text-lg">
                      {current.text}
                    </p>
                  </div>
                </div>
                <p className="pointer-events-none absolute inset-x-0 bottom-[2.5%] text-center text-[0.9rem] text-white/80">
                  {lang === "bn"
                    ? `${userMade ? "আপনার দেওয়া" : "মাপা"}: প্রজাতি, ব্যাস, উচ্চতা। আঁকা: অবস্থান, পাতার ছাউনি, পানি ও প্রাণী।`
                    : `${userMade ? "Entered by you" : "Measured"}: species, diameter, height. Drawn: positions, crowns, water and wildlife.`}
                </p>
              </>
            )}
          </div>

          <p className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span aria-live="polite">
              {hover === null
                ? tr(HINTS[view])
                : `${hover.name}: ${hover.tree.species}, ${String(hover.tree.dbh)} cm, ${String(hover.tree.height)} m`}
            </span>
            <span>
              {evidence
                ? tr(
                    "Evidence view. {measured}: species, diameter, height. Drawn: positions and the plot outline.",
                    { measured: tr(measured) },
                  )
                : userMade
                  ? tr("Conceptual visualization. Sizes are your entries, positions are drawn.")
                  : tr("Conceptual visualization. Measurements are real, positions are drawn.")}
            </span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {mapped
              ? mappedSettingOf(plot.position, sceneDates(plot.site), placement, tr)
              : settingOf(plot.position, tr)}
          </p>
        </section>

        {/* Selected tree and plot evidence */}
        <aside className="order-3 space-y-6">
          {selected === null ? (
            <Card className="gap-2 p-5">
              <h2 className="flex items-center gap-2 font-semibold">
                <Crosshair className="h-4 w-4 text-primary" /> {tr("Tree details")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {tr(
                  "Click a tree in the scene, or use Locate in the records below, to see what was measured for it.",
                )}
              </p>
            </Card>
          ) : (
            <TreeDetails
              picked={selected}
              record={
                selected.kind === "tree"
                  ? trees[selected.index]?.record
                  : selected.kind === "sapling"
                    ? saplings[selected.index]?.record
                    : undefined
              }
              share={carbonOf(selected.tree) / largest}
              plotId={plot.id}
              source={source}
              userMade={userMade}
              onClose={() => twin.current?.clearSelection()}
              onLocate={
                selected.kind === "context"
                  ? null
                  : () => {
                      if (selected.kind !== "context") locate(selected.kind, selected.index);
                    }
              }
            />
          )}

          <Card className="gap-4 p-5">
            <h2 className="font-semibold">{tr("Plot evidence")}</h2>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Fact
                k={tr("Stand age")}
                v={
                  plot.ageYears === null
                    ? tr("Not recorded")
                    : tr("{ageYears} years", { ageYears: String(plot.ageYears) })
                }
              />
              <Fact
                k={tr("Tidal position")}
                v={plot.position === null ? tr("Not recorded") : tr(plot.position)}
              />
              <Fact k={tr("Trees")} v={String(trees.length)} />
              <Fact k={tr("Saplings")} v={String(saplings.length)} />
              {userMade ? (
                <Fact k={tr("Made by")} v={tr("You, on this device")} />
              ) : (
                <Fact k={tr("Surveyed")} v={plot.surveyedAt ?? tr("Not recorded")} />
              )}
              <Fact k={tr("Structure index")} v={whole(plot.structureIndex)} />
            </dl>
            {estimate === null ? (
              <p className="text-sm text-muted-foreground">
                {userMade
                  ? tr(
                      "No surveyed stand at this site has an estimate, so there is no indicative figure.",
                    )
                  : tr(
                      "No stand age or tidal position was recorded for this plot, so it has no estimate and no lower bound.",
                    )}
              </p>
            ) : (
              <div className="space-y-3 border-t pt-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {userMade ? tr("Indicative lower bound") : tr("Lower bound")}
                    </p>
                    <p className="text-2xl font-bold">{whole(estimate.lower)}</p>
                  </div>
                  <BasisBadge basis={userMade ? "Indicative" : "Estimated"} />
                </div>
                <Split
                  estimate={estimate.point}
                  lower={estimate.lower}
                  label={tr("Conservative share")}
                  keptAs={userMade ? "lower bound" : "creditable"}
                />
                <p className="text-xs text-muted-foreground">
                  {tr("Structure index units, not tonnes of carbon. Estimate {point}.", {
                    point: whole(estimate.point),
                  })}{" "}
                  {userMade &&
                    tr(" Indicative only, not creditable: a credit needs a field survey.")}
                </p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" asChild>
                <a href="#records">{tr("Plot records")}</a>
              </Button>
              <Button variant="outline" asChild>
                {userMade ? (
                  <a href="#builder">{tr("Edit the plot")}</a>
                ) : (
                  <a href={`/map?plot=${plot.id}`}>{tr("Show on map")}</a>
                )}
              </Button>
            </div>
          </Card>
        </aside>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Card className="gap-3 p-5">
          <h2 className="font-semibold">{userMade ? tr("Your entries") : tr("Field records")}</h2>
          {userMade ? (
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li>
                <b className="text-foreground">{trees.length}</b> {tr("trees and")}{" "}
                <b className="text-foreground">{saplings.length}</b> {tr("saplings entered")}
              </li>
              <li>{tr("Entered for each plant: species, stem diameter, height")}</li>
              <li>{tr("Kept in this browser only; nothing is sent to the C6·BD servers")}</li>
            </ul>
          ) : (
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li>
                <b className="text-foreground">{trees.length}</b> {tr("trees and")}{" "}
                <b className="text-foreground">{saplings.length}</b> {tr("saplings measured")}
              </li>
              <li>
                {tr("Survey date:")} {plot.surveyedAt ?? "not recorded"}
              </li>
              <li>{tr("Recorded for each plant: species, stem diameter, height")}</li>
              <li>{tr("Not in the survey: where each plant stands, crown size, photographs")}</li>
            </ul>
          )}
        </Card>

        <Card className="gap-3 p-5">
          <h2 className="font-semibold">{tr("Species inventory")}</h2>
          <ul className="space-y-2 text-sm">
            {ranked.map(([name, n]) => (
              <li key={name}>
                <p className="flex justify-between gap-2">
                  <span>
                    <i>{name}</i>
                    {localName(name) !== null && (
                      <span className="text-muted-foreground"> ({localName(name)})</span>
                    )}
                  </span>
                  <span className="font-medium">{n}</span>
                </p>
                <div className="mt-1 h-1.5 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${String((n / Math.max(own.length, 1)) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="gap-3 p-5">
          <h2 className="font-semibold">{tr("Methodology")}</h2>
          <p className="text-sm text-muted-foreground">
            {tr(
              "The structure index adds up diameter squared times height over the plot. It describes tree size and is not a carbon amount. The estimate comes from a model of stand age, tidal position and location fitted on other sites, and the lower bound is the value the plot is expected to meet nine times in ten. Only the lower bound could back a credit.",
            )}
          </p>
          <Button variant="outline" size="sm" asChild className="self-start">
            <a href="/estimates">{tr("How the bound is checked")}</a>
          </Button>
        </Card>

        <Card className="gap-3 p-5">
          <h2 className="font-semibold">{tr("Source and provenance")}</h2>
          <p className="text-sm text-muted-foreground">
            {userMade
              ? tr(
                  "Trees: entered by you. Indicative figure: read off the estimates for surveyed stands in {title}, {attribution} {licence}.",
                  { title: source.title, attribution: source.attribution, licence: source.licence },
                )
              : `${source.title}, ${source.attribution} ${source.licence}.`}
          </p>
          {mapped ? (
            <>
              <p className="text-sm text-muted-foreground">
                {tr(
                  "Drawn, not measured: tree positions, branches, crowns, leaf gloss and turning leaves (a typical form for each species), roots, the trees standing on the map's mangrove and woodland, the young trees beneath them, the trees and coconut palms where the map shows villages and homestead groves, the tong ghor (huts on stilts) in the forest, wind, cloud shadows, birds and falling leaves. Sky and textures: Poly Haven, CC0.",
                )}
              </p>
              {siteNote !== null && <p className="text-sm text-muted-foreground">{tr(siteNote)}</p>}
              <ul className="space-y-1 text-sm text-muted-foreground">
                {MAP_SOURCES.map((m) => (
                  <li key={m.layer}>
                    {m.layer}:{" "}
                    <a href={m.url} target="_blank" rel="noreferrer" className="underline">
                      {m.title}
                    </a>
                    , {m.attribution}. {m.licence}.
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {tr(
                "Drawn, not measured: tree positions, branches, crowns, leaf gloss and turning leaves (a typical form for each species), roots, mud, and the shore, creek or embankment around the plot (set by its tidal position), wind, cloud shadows, birds and falling leaves. Sky and textures: Poly Haven, CC0.",
              )}
            </p>
          )}
          <Button variant="outline" size="sm" asChild className="self-start">
            <a href={source.url} target="_blank" rel="noreferrer">
              {tr("Open the dataset")}
            </a>
          </Button>
        </Card>
      </div>

      {!userMade && (
        <BiomassPanel
          plotId={plot.id}
          trees={trees}
          saplings={saplings}
          source={source}
          onShowColour={
            ready
              ? () => {
                  // The colour is off in the evidence view, so leave it, and show the whole stand.
                  setEvidence(false);
                  setLayers((l) => ({ ...l, biomass: true }));
                  go("aerial");
                  frame.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                }
              : undefined
          }
        />
      )}

      {!userMade && (
        <CrossSection plotId={plot.id} trees={trees} saplings={saplings} soil={soil ?? null} />
      )}

      {soil !== undefined && <SoilProfile plotId={plot.id} soil={soil} source={source} />}

      {!userMade && history !== undefined && history !== null && (
        <TimelinePanel plotId={plot.id} history={history} />
      )}
      {!userMade && history === null && (
        <Card id="timeline" className="scroll-mt-24 gap-1 p-5">
          <h2 className="font-semibold">{tr("Stand over time")}</h2>
          <p className="text-sm text-muted-foreground">
            {tr(
              "{id} is a natural Sundarbans reference plot with no planting age, so it has no age curve. The timeline is shown for the plantation plots.",
              { id: plot.id },
            )}
          </p>
        </Card>
      )}

      <Card id="records" className="scroll-mt-24 gap-3 p-5">
        <h2 className="font-semibold">
          {tr("Tree records ({length} trees, {length2} saplings)", {
            length: trees.length,
            length2: saplings.length,
          })}
        </h2>
        {!userMade && flaggedCount > 0 && (
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            {flaggedCount === 1
              ? tr("One stem falls")
              : tr("{flaggedCount} stems fall", { flaggedCount: String(flaggedCount) })}{" "}
            {tr(
              "outside the size classes of the source paper. They are kept as published and marked; the tree details say why.",
            )}
          </p>
        )}
        {files.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {tr("Source row: the row of each stem in")}{" "}
            <span className="break-all">{files.join(" and ")}</span>{" "}
            {tr(
              "of the published data set (the header is row 1), with the stem's number on the field sheet.",
            )}
          </p>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Tag")}</TableHead>
              <TableHead>{tr("Species")}</TableHead>
              <TableHead className="hidden sm:table-cell">{tr("Local name")}</TableHead>
              <TableHead className="text-right">{tr("Diameter (cm)")}</TableHead>
              <TableHead className="text-right">{tr("Height (m)")}</TableHead>
              {files.length > 0 && (
                <TableHead className="hidden text-right md:table-cell">
                  {tr("Source row")}
                </TableHead>
              )}
              <TableHead className="text-right">
                <span className="sr-only">{tr("Locate")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(
              [
                ...trees.map((t, i) => ({ t, kind: "tree" as const, i })),
                ...saplings.map((t, i) => ({ t, kind: "sapling" as const, i })),
              ] as const
            ).map(({ t, kind, i }) => {
              const tag = `${kind === "tree" ? "T" : "S"}${String(i + 1)}`;
              const active = selected?.kind === kind && selected.index === i;
              return (
                <TableRow key={tag} id={tag} className={cn(active && "bg-accent/40")}>
                  <TableCell className="font-mono whitespace-nowrap">
                    {tag}
                    {!userMade && flagged(kind, t) && (
                      <TriangleAlert
                        role="img"
                        aria-label={tr("Outside the paper's size classes")}
                        className="ml-1 inline h-3.5 w-3.5 text-amber-600"
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    <i>{t.species}</i>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {localName(t.species) ?? ""}
                  </TableCell>
                  <TableCell className="text-right">{t.dbh}</TableCell>
                  <TableCell className="text-right">{t.height}</TableCell>
                  {files.length > 0 && (
                    <TableCell className="hidden text-right text-muted-foreground tabular-nums md:table-cell">
                      {t.record === undefined
                        ? tr("Not recorded")
                        : `${String(t.record.row)}${t.record.fieldNo === null ? "" : `, no. ${String(t.record.fieldNo)}`}`}
                    </TableCell>
                  )}
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!ready}
                      onClick={() => {
                        locate(kind, i);
                      }}
                    >
                      <Crosshair /> {tr("Locate")}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function Fact({ k, v }: { readonly k: string; readonly v: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="font-medium">{v}</dd>
    </div>
  );
}

function TreeDetails({
  picked,
  record,
  share,
  plotId,
  source,
  userMade,
  onClose,
  onLocate,
}: {
  readonly picked: Picked;
  readonly record: StemRecord | undefined;
  readonly share: number;
  readonly plotId: string;
  readonly source: Source;
  readonly userMade: boolean;
  readonly onClose: () => void;
  readonly onLocate: (() => void) | null;
}) {
  const tr = useTr();
  const { tree } = picked;
  const local = localName(tree.species);
  const own = picked.kind !== "context";
  const biomass = treeBiomass(tree);
  return (
    <Card className="gap-4 p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">
            {own ? `${picked.name}, plot ${plotId}` : picked.name}
          </p>
          <h2 className="text-lg font-semibold">
            <i>{tree.species}</i>
          </h2>
          {local !== null && (
            <p className="text-sm text-muted-foreground">{tr("Local name: {local}", { local })}</p>
          )}
        </div>
        <button
          type="button"
          aria-label={tr("Close tree details")}
          onClick={onClose}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <Fact k={tr("Diameter at breast height")} v={tr("{dbh} cm", { dbh: String(tree.dbh) })} />
        <Fact k={tr("Height")} v={tr("{height} m", { height: String(tree.height) })} />
        <Fact k={tr("Structure value")} v={whole(structureOf(tree))} />
        <Fact k={tr("Above-ground biomass")} v={tr("{v} kg", { v: biomass.agb.toFixed(1) })} />
        <Fact k={tr("Root biomass")} v={tr("{v} kg", { v: biomass.bgb.toFixed(1) })} />
        <Fact k={tr("Carbon")} v={tr("{v} kg C", { v: biomass.carbon.toFixed(1) })} />
        {own && (
          <Fact
            k={tr("Carbon, of largest in plot")}
            v={tr("{v}%", { v: (share * 100).toFixed(0) })}
          />
        )}
      </dl>
      <p className="text-xs text-muted-foreground">
        {tr("Biomass by {name} and Komiyama et al. (2008) for roots, as in the source paper.", {
          name: EQUATIONS[biomass.equation].name,
        })}{" "}
        {biomass.outsideRange &&
          tr(" This stem lies outside the range the equation was fitted on.")}
      </p>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <BasisBadge basis={own && userMade ? "Entered" : "Measured"} />{" "}
        {tr("species, diameter, height")}{" "}
        <BasisBadge basis={own && userMade ? "Indicative" : "Estimated"} />{" "}
        {tr("biomass and carbon")} <BasisBadge basis="Drawn" /> {tr("position and shape")}
      </div>
      <section className="space-y-2 border-t pt-3">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {tr("Inspection")}
        </h3>
        <StemDiagram dbh={tree.dbh} height={tree.height} tag={shortName(picked, tr)} />
        {!(own && userMade) && (
          <>
            <ul className="space-y-1.5 text-xs">
              {stemChecks(picked.kind === "sapling" ? "sapling" : "tree", tree, tr).map((c) => (
                <li key={c.label} className="flex items-start gap-1.5">
                  {c.ok ? (
                    <CircleCheck className="mt-px h-3.5 w-3.5 shrink-0 text-primary" />
                  ) : (
                    <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0 text-amber-600" />
                  )}
                  <span>
                    <span className="font-medium">{c.label}:</span> {c.note}
                  </span>
                </li>
              ))}
            </ul>
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">{tr("How it was measured")}</summary>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                {methodLines(picked.kind === "sapling" ? "sapling" : "tree", tr).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="mt-1.5">{tr("Source: {cite}.", { cite: SURVEY_METHOD.cite })}</p>
            </details>
          </>
        )}
      </section>
      <p className="text-xs text-muted-foreground">
        {tr("Source:")} {own && userMade ? "entered by you" : source.title}
        {record !== undefined && (
          <>
            {tr("; record")} <span className="break-all">{record.file}</span>
            <span className="whitespace-nowrap">
              {recordText(record)?.slice(record.file.length)}
            </span>
          </>
        )}
      </p>
      {own && (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={`#${picked.kind === "tree" ? "T" : "S"}${String(picked.index + 1)}`}>
              {tr("View record")}
            </a>
          </Button>
          {onLocate !== null && (
            <Button size="sm" onClick={onLocate}>
              <Crosshair /> {tr("Locate in plot")}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

/** The field walk's survey round: walk from plant to plant in the order they were recorded. */
function SurveyRound({
  round,
  at,
  trees,
  saplings,
  userMade,
  onWalk,
  whereRef,
  awayRef,
}: {
  readonly round: readonly RoundStop[];
  readonly at: number;
  readonly trees: readonly StemTree[];
  readonly saplings: readonly StemTree[];
  readonly userMade: boolean;
  readonly onWalk: (i: number) => void;
  readonly whereRef: React.RefObject<HTMLParagraphElement | null>;
  readonly awayRef: React.RefObject<HTMLSpanElement | null>;
}) {
  const tr = useTr();
  const stop = round[at];
  const plant =
    stop === undefined ? undefined : (stop.kind === "tree" ? trees : saplings)[stop.index];
  const record = plant?.record === undefined ? null : recordText(plant.record);
  const local = plant === undefined ? null : localName(plant.species);
  return (
    <div className="absolute top-[6.25rem] right-16 left-3 rounded-lg border bg-background/95 p-3 text-xs shadow-lg backdrop-blur sm:top-12 sm:right-auto sm:w-72">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">{tr("Survey round")}</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={tr("Walk to the previous plant")}
            disabled={at <= 0}
            onClick={() => {
              onWalk(at - 1);
            }}
            className="grid h-7 w-7 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="tabular-nums">
            {at + 1} {tr("of {length}", { length: round.length })}
          </span>
          <button
            type="button"
            aria-label={tr("Walk to the next plant")}
            disabled={at >= round.length - 1}
            onClick={() => {
              onWalk(at + 1);
            }}
            className="grid h-7 w-7 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      {stop !== undefined && plant !== undefined && (
        <>
          <p className="mt-1.5">
            <span className="mr-1.5 rounded bg-primary px-1.5 py-0.5 font-semibold text-primary-foreground">
              {stop.tag}
            </span>
            <i>{plant.species}</i>
            {local !== null && <span className="text-muted-foreground"> ({local})</span>}
          </p>
          <p className="mt-1 text-muted-foreground">
            {tr("Diameter {dbh} cm at breast height, height {height} m", {
              dbh: plant.dbh,
              height: plant.height,
            })}
          </p>
          {record !== null && (
            <p className="mt-0.5 hidden break-words text-muted-foreground sm:block">{record}</p>
          )}
          <div className="mt-2 flex items-center justify-between gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-7"
              onClick={() => {
                onWalk(at);
              }}
            >
              <Footprints /> {tr("Walk to {tag}", { tag: stop.tag })}
            </Button>
            <span ref={awayRef} className="text-muted-foreground tabular-nums" />
          </div>
        </>
      )}
      <p ref={whereRef} className="mt-1.5 text-muted-foreground" />
      <p className="mt-1 hidden text-[0.9rem] text-muted-foreground sm:block">
        {userMade ? "Entered" : "Measured"}
        {tr(": species, diameter, height. Drawn: where the stems stand.")}
      </p>
    </div>
  );
}
