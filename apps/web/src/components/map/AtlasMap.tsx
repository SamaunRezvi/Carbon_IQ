"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  type LngLatBoundsLike,
  Map as MapLibreMap,
  ScaleControl,
  type StyleSpecification,
  setWorkerUrl,
} from "maplibre-gl";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  ChevronLeft,
  Expand,
  Layers,
  Maximize,
  Minimize,
  Minus,
  Plus,
  Rotate3d,
  Search,
  X,
} from "lucide-react";
import { Split } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SITE_PHOTO } from "@/lib/places";
import type { PlotCollection, PlotFeature, PlotProperties } from "@/lib/plots";
import { cn } from "@/lib/utils";
import { useTr } from "@/components/i18n/tr-provider";
import { soldWords, type SoldKind } from "@/lib/sold-words";

const WORKER_URL = "/vendor/maplibre/maplibre-gl-worker.mjs";
const STREET_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const DATA_CREDIT =
  '<a href="https://doi.org/10.6084/m9.figshare.22226563">Plots: Uddin and Lovelock 2023, CC BY 4.0</a>';

// Satellite imagery with place names on top, the usual hybrid view. Imagery at the survey sites
// stops at zoom 18 (zoom 19 returns a 'not yet available' tile), so closer views enlarge zoom 18.
const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    imagery: {
      type: "raster",
      tiles: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`],
      tileSize: 256,
      maxzoom: 18,
      attribution: "Imagery: Esri, Maxar, Earthstar Geographics, GIS User Community",
    },
    names: {
      type: "raster",
      tiles: [`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`],
      tileSize: 256,
      maxzoom: 18,
    },
  },
  layers: [
    { id: "imagery", type: "raster", source: "imagery" },
    { id: "names", type: "raster", source: "names" },
  ],
};

export const STAND_COLOUR = { plantation: "#c8f04a", reference: "#f4a63a" } as const;

export interface PlotEstimate {
  readonly point: number;
  readonly lower: number;
}

interface Props {
  readonly plots: PlotCollection;
  readonly estimates: Readonly<Record<string, PlotEstimate>>;
  /** Plots with tree records, which can be opened as a 3D twin. */
  readonly twins: readonly string[];
  readonly sold?: Readonly<Record<string, SoldKind>>;
  readonly initial: string | null;
}

type Base = "satellite" | "street";

function boundsOf(features: readonly PlotFeature[]): LngLatBoundsLike {
  const lons = features.map((f) => f.geometry.coordinates[0]);
  const lats = features.map((f) => f.geometry.coordinates[1]);
  return [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)],
  ];
}

const whole = (v: number): string => Math.round(v).toLocaleString("en");

// Room for the side panel on wide screens, so no plot is hidden under it.
const wide = (): boolean => window.matchMedia("(min-width: 640px)").matches;
const padding = () =>
  wide()
    ? { top: 80, right: 80, bottom: 48, left: 430 }
    : { top: 140, right: 40, bottom: 40, left: 40 };

export function AtlasMap({ plots, estimates, twins, sold = {}, initial }: Props) {
  const tr = useTr();
  const frame = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [base, setBase] = useState<Base>("satellite");
  const [selected, setSelected] = useState<string | null>(initial);
  const [site, setSite] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [bearing, setBearing] = useState(0);
  const [tilted, setTilted] = useState(false);
  const [full, setFull] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const byId = useMemo(
    () => new Map(plots.features.map((f) => [f.properties.id, f] as const)),
    [plots],
  );
  const sites = useMemo(() => {
    const groups = new Map<string, PlotFeature[]>();
    for (const f of plots.features) {
      const list = groups.get(f.properties.site) ?? [];
      list.push(f);
      groups.set(f.properties.site, list);
    }
    return [...groups].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [plots]);
  const siteCentres = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: sites.map(([name, list]) => ({
        type: "Feature" as const,
        properties: { name, count: list.length },
        geometry: {
          type: "Point" as const,
          coordinates: [
            list.reduce((s, f) => s + f.geometry.coordinates[0], 0) / list.length,
            list.reduce((s, f) => s + f.geometry.coordinates[1], 0) / list.length,
          ],
        },
      })),
    }),
    [sites],
  );

  // The plot layers live in the style, so they are added again whenever the base map changes.
  const addLayers = useCallback(
    (m: MapLibreMap) => {
      if (m.getSource("plots") !== undefined) return;
      m.addSource("plots", { type: "geojson", data: plots, promoteId: "id" });
      m.addSource("sites", { type: "geojson", data: siteCentres });
      m.addLayer({
        id: "plot-halo",
        type: "circle",
        source: "plots",
        paint: {
          "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], 16, 0],
          "circle-color": "#ffffff",
          "circle-opacity": 0.35,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
      m.addLayer({
        id: "plots",
        type: "circle",
        source: "plots",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 3.5, 12, 6, 16, 9],
          "circle-color": [
            "match",
            ["get", "stand"],
            "reference",
            STAND_COLOUR.reference,
            STAND_COLOUR.plantation,
          ],
          "circle-stroke-color": "#17261e",
          "circle-stroke-width": 1.5,
        },
      });
      m.addLayer({
        id: "plot-names",
        type: "symbol",
        source: "plots",
        minzoom: 14,
        layout: {
          "text-field": ["get", "id"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 12,
          "text-offset": [0, 1.3],
          "text-anchor": "top",
        },
        paint: { "text-color": "#ffffff", "text-halo-color": "#17261e", "text-halo-width": 1.5 },
      });
      m.addLayer({
        id: "site-names",
        type: "symbol",
        source: "sites",
        maxzoom: 11,
        layout: {
          "text-field": [
            "format",
            ["get", "name"],
            {},
            "\n",
            {},
            ["concat", ["to-string", ["get", "count"]], " plots"],
            { "font-scale": 0.8 },
          ],
          "text-font": ["Noto Sans Regular"],
          "text-size": 13,
          "text-offset": [0, 1.2],
          "text-anchor": "top",
        },
        paint: { "text-color": "#ffffff", "text-halo-color": "#17261e", "text-halo-width": 1.6 },
      });
      const current = selectedRef.current;
      if (current !== null) m.setFeatureState({ source: "plots", id: current }, { selected: true });
    },
    [plots, siteCentres],
  );

  useEffect(() => {
    if (container.current === null) return;
    setWorkerUrl(WORKER_URL);
    const start = initial === null ? undefined : byId.get(initial);
    const m = new MapLibreMap({
      container: container.current,
      style: SATELLITE_STYLE,
      ...(start === undefined
        ? { bounds: boundsOf(plots.features), fitBoundsOptions: { padding: padding() } }
        : { center: start.geometry.coordinates, zoom: 16 }),
      maxPitch: 70,
      attributionControl: { compact: true, customAttribution: DATA_CREDIT },
    });
    map.current = m;
    // On a phone the list would cover the map, so it starts closed there.
    if (!wide() && initial === null) setPanelOpen(false);
    m.addControl(new ScaleControl({ unit: "metric" }), "bottom-right");
    m.on("style.load", () => {
      addLayers(m);
    });
    m.on("click", "plots", (event) => {
      const id = event.features?.[0]?.properties.id as unknown;
      if (typeof id === "string") setSelected(id);
    });
    m.on("mouseenter", "plots", () => {
      m.getCanvas().style.cursor = "pointer";
    });
    m.on("mouseleave", "plots", () => {
      m.getCanvas().style.cursor = "";
    });
    m.on("rotate", () => {
      setBearing(m.getBearing());
    });
    m.on("pitchend", () => {
      setTilted(m.getPitch() > 5);
    });
    return () => {
      m.remove();
      map.current = null;
    };
    // The map is created once; later changes go through the effects below.
  }, []);

  // Selection: mark the point, fly to it and keep the address bar shareable.
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const m = map.current;
    if (m === null) return;
    if (m.getSource("plots") !== undefined) {
      if (previous.current !== null) {
        m.setFeatureState({ source: "plots", id: previous.current }, { selected: false });
      }
      if (selected !== null)
        m.setFeatureState({ source: "plots", id: selected }, { selected: true });
    }
    previous.current = selected;
    const url = new URL(window.location.href);
    if (selected === null) url.searchParams.delete("plot");
    else url.searchParams.set("plot", selected);
    window.history.replaceState(null, "", url);
    if (selected === null) return;
    const f = byId.get(selected);
    if (f === undefined) return;
    setSite(f.properties.site);
    setPanelOpen(true);
    m.flyTo({
      center: f.geometry.coordinates,
      zoom: Math.max(m.getZoom(), 16),
      speed: 1.4,
      offset: wide() ? [190, 0] : [0, -120],
    });
  }, [selected, byId]);

  const shownBase = useRef<Base>("satellite");
  useEffect(() => {
    const m = map.current;
    if (m === null || shownBase.current === base) return;
    shownBase.current = base;
    m.setStyle(base === "satellite" ? SATELLITE_STYLE : STREET_STYLE);
  }, [base]);

  useEffect(() => {
    const change = (): void => {
      setFull(document.fullscreenElement === frame.current);
    };
    document.addEventListener("fullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
    };
  }, []);

  const showSite = (name: string | null): void => {
    setSelected(null);
    setSite(name);
    const list = name === null ? plots.features : (sites.find(([n]) => n === name)?.[1] ?? []);
    if (list.length > 0) {
      map.current?.fitBounds(boundsOf(list), { padding: padding(), maxZoom: 15 });
    }
  };

  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length === 0) return [];
    const siteHits = sites
      .filter(([name]) => name.toLowerCase().includes(q))
      .map(([name, list]) => ({
        kind: "site" as const,
        key: name,
        label: name,
        note: `${String(list.length)} plots`,
      }));
    const plotHits = plots.features
      .filter((f) => f.properties.id.toLowerCase().includes(q))
      .slice(0, 8)
      .map((f) => ({
        kind: "plot" as const,
        key: f.properties.id,
        label: f.properties.id,
        note: f.properties.site,
      }));
    return [...siteHits, ...plotHits].slice(0, 10);
  }, [query, sites, plots]);

  const plot = selected === null ? undefined : byId.get(selected)?.properties;
  const tools: readonly { label: string; icon: typeof Plus; run: () => void; on?: boolean }[] = [
    { label: tr("Zoom in"), icon: Plus, run: () => map.current?.zoomIn() },
    { label: tr("Zoom out"), icon: Minus, run: () => map.current?.zoomOut() },
    {
      label: tilted ? tr("Flat view") : tr("Tilt to 3D"),
      icon: Rotate3d,
      on: tilted,
      run: () => {
        map.current?.easeTo({ pitch: tilted ? 0 : 60, bearing: tilted ? 0 : -25, duration: 900 });
      },
    },
    {
      label: tr("Show all plots"),
      icon: Expand,
      run: () => {
        showSite(null);
      },
    },
    {
      label: full ? tr("Leave full screen") : tr("Full screen"),
      icon: full ? Minimize : Maximize,
      run: () => {
        if (document.fullscreenElement === null) void frame.current?.requestFullscreen();
        else void document.exitFullscreen();
      },
    },
  ];

  return (
    <div
      ref={frame}
      className={cn(
        "relative bg-muted",
        full ? "h-screen" : "h-[calc(100dvh-4rem)] sm:h-[calc(100dvh-5rem)]",
      )}
    >
      <div
        ref={container}
        className="h-full w-full"
        role="region"
        aria-label={tr("Map of surveyed plots")}
      />

      {/* Search and the side panel */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-col gap-3 sm:right-auto sm:w-[23rem]">
        <div className="pointer-events-auto relative">
          <label className="flex h-12 items-center gap-3 rounded-full border bg-background px-4 shadow-md">
            <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
            <span className="sr-only">{tr("Search plots and sites")}</span>
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
              }}
              placeholder={tr("Search a plot ID or site")}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            {query !== "" && (
              <button
                type="button"
                aria-label={tr("Clear search")}
                onClick={() => {
                  setQuery("");
                }}
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </label>
          {found.length > 0 && (
            <ul className="absolute inset-x-0 top-14 z-10 overflow-hidden rounded-xl border bg-background py-1 shadow-lg">
              {found.map((r) => (
                <li key={`${r.kind}-${r.key}`}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm hover:bg-muted"
                    onClick={() => {
                      setQuery("");
                      if (r.kind === "site") showSite(r.key);
                      else setSelected(r.key);
                    }}
                  >
                    <span className={r.kind === "plot" ? "font-mono" : "font-medium"}>
                      {r.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{r.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {panelOpen && (
          <Card className="pointer-events-auto max-h-[calc(100dvh-14rem)] gap-0 overflow-y-auto p-0 shadow-lg max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[48dvh] max-sm:rounded-b-none">
            {plot === undefined ? (
              <SiteList
                sites={sites}
                site={site}
                onSite={showSite}
                onPlot={setSelected}
                onClose={() => {
                  setPanelOpen(false);
                }}
              />
            ) : (
              <PlotPanel
                plot={plot}
                coordinates={byId.get(plot.id)?.geometry.coordinates ?? [0, 0]}
                estimate={estimates[plot.id] ?? null}
                hasTwin={twins.includes(plot.id)}
                sold={sold[plot.id] ?? null}
                onBack={() => {
                  setSelected(null);
                }}
              />
            )}
          </Card>
        )}
        {!panelOpen && (
          <Button
            className="pointer-events-auto self-start shadow-md"
            variant="secondary"
            onClick={() => {
              setPanelOpen(true);
            }}
          >
            {tr("Show plot list")}
          </Button>
        )}
      </div>

      {/* Map tools */}
      <div className="absolute top-3 right-3 flex flex-col gap-2 max-sm:top-20">
        <button
          type="button"
          title={tr("Reset to north")}
          aria-label={tr("Reset to north")}
          onClick={() => map.current?.resetNorthPitch()}
          className="grid h-10 w-10 place-items-center rounded-full border bg-background shadow-md"
        >
          <span
            className="relative block h-6 w-6"
            style={{ transform: `rotate(${String(-bearing)}deg)` }}
          >
            <span className="absolute top-0 left-1/2 h-3 w-1.5 -translate-x-1/2 rounded-t-full bg-red-600" />
            <span className="absolute bottom-0 left-1/2 h-3 w-1.5 -translate-x-1/2 rounded-b-full bg-muted-foreground/50" />
          </span>
        </button>
        <div className="flex flex-col overflow-hidden rounded-lg border bg-background shadow-md">
          {tools.map(({ label, icon: Icon, run, on }) => (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={on}
              onClick={run}
              className={cn(
                "grid h-10 w-10 place-items-center border-b last:border-b-0 hover:bg-muted",
                on === true && "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {/* Base map switch */}
      <button
        type="button"
        onClick={() => {
          setBase(base === "satellite" ? "street" : "satellite");
        }}
        className="absolute bottom-8 left-3 flex h-16 w-16 flex-col items-center justify-end overflow-hidden rounded-lg border-2 border-white bg-cover bg-center pb-1 text-xs font-medium text-white shadow-lg max-sm:hidden"
        style={{
          backgroundImage:
            base === "satellite"
              ? "linear-gradient(180deg, #e8eee6, #cfd8cb)"
              : "url(https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/9/223/384)",
        }}
        aria-label={base === "satellite" ? tr("Switch to street map") : tr("Switch to satellite")}
      >
        <Layers
          className={cn("mb-auto mt-2 h-5 w-5", base === "satellite" ? "text-foreground" : "")}
        />
        <span className={base === "satellite" ? "text-foreground" : "drop-shadow"}>
          {base === "satellite" ? tr("Map") : tr("Satellite")}
        </span>
      </button>
    </div>
  );
}

function SiteList({
  sites,
  site,
  onSite,
  onPlot,
  onClose,
}: {
  readonly sites: readonly (readonly [string, PlotFeature[]])[];
  readonly site: string | null;
  readonly onSite: (name: string | null) => void;
  readonly onPlot: (id: string) => void;
  readonly onClose: () => void;
}) {
  const tr = useTr();
  const list = site === null ? null : (sites.find(([n]) => n === site)?.[1] ?? []);
  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        {list === null ? (
          <h1 className="text-lg font-semibold">{tr("Surveyed plots")}</h1>
        ) : (
          <button
            type="button"
            onClick={() => {
              onSite(null);
            }}
            className="flex items-center gap-1 text-lg font-semibold hover:text-primary"
          >
            <ChevronLeft className="h-5 w-5" /> {site}
          </button>
        )}
        <button
          type="button"
          aria-label={tr("Hide the list")}
          onClick={onClose}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span
            className="h-3 w-3 rounded-full border border-[#17261e]"
            style={{ background: STAND_COLOUR.plantation }}
          />{" "}
          {tr("Plantation")}
        </li>
        <li className="flex items-center gap-1.5">
          <span
            className="h-3 w-3 rounded-full border border-[#17261e]"
            style={{ background: STAND_COLOUR.reference }}
          />{" "}
          {tr("Reference (Sundarbans)")}
        </li>
      </ul>
      {list === null ? (
        <ul className="space-y-1">
          {sites.map(([name, plotsHere]) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => {
                  onSite(name);
                }}
                className="flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
              >
                <span>
                  {name}
                  <small className="block text-xs text-muted-foreground">
                    {plotsHere[0]?.properties.region}
                  </small>
                </span>
                <span className="text-muted-foreground">{plotsHere.length}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-1">
          {list.map((f) => (
            <li key={f.properties.id}>
              <button
                type="button"
                onClick={() => {
                  onPlot(f.properties.id);
                }}
                className="flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
              >
                <span className="font-mono">{f.properties.id}</span>
                <span className="text-xs text-muted-foreground">
                  {f.properties.position === null
                    ? tr("Position not recorded")
                    : tr(f.properties.position)}
                  {tr(", {trees} trees", { trees: f.properties.trees })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {tr(
          "Points are subplot locations from a published survey dataset (Uddin and Lovelock, Figshare, 2023, CC BY 4.0).",
        )}
      </p>
    </div>
  );
}

function PlotPanel({
  plot,
  coordinates,
  estimate,
  hasTwin,
  sold,
  onBack,
}: {
  readonly plot: PlotProperties;
  readonly coordinates: readonly [number, number];
  readonly estimate: PlotEstimate | null;
  readonly hasTwin: boolean;
  readonly sold: SoldKind | null;
  readonly onBack: () => void;
}) {
  const tr = useTr();
  const photo = SITE_PHOTO[plot.site];
  const facts: readonly [string, string][] = [
    [tr("Stand"), plot.stand === "plantation" ? tr("Plantation") : tr("Reference (Sundarbans)")],
    [tr("Tidal position"), plot.position === null ? tr("Not recorded") : tr(plot.position)],
    [
      tr("Stand age"),
      plot.ageYears === null
        ? tr("Not recorded")
        : tr("{ageYears} years", { ageYears: String(plot.ageYears) }),
    ],
    [tr("Surveyed"), plot.surveyedAt ?? tr("Not recorded")],
    [tr("Trees measured"), String(plot.trees)],
    [tr("Structure index"), whole(plot.structureIndex)],
  ];
  return (
    <div>
      {photo !== undefined && (
        <figure className="relative h-40 w-full">
          <Image
            src={photo.src}
            alt={`Mangroves at ${photo.place}`}
            fill
            sizes="23rem"
            className="object-cover"
          />
          <figcaption className="absolute inset-x-0 bottom-0 bg-black/55 px-3 py-1 text-[0.9rem] text-white">
            {tr("Photo of the area, not this plot.")}{" "}
            <a href={photo.page} target="_blank" rel="noreferrer" className="underline">
              {photo.author}, {photo.licence}
            </a>
          </figcaption>
        </figure>
      )}
      <div className="space-y-4 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="font-mono text-xl font-semibold">{plot.id}</h1>
            {sold !== null && (
              <span className="mt-1 inline-block rounded-full bg-primary px-2.5 py-0.5 text-sm font-medium text-primary-foreground">
                {soldWords(tr, sold)}
              </span>
            )}
            <p className="text-sm text-muted-foreground">
              {plot.site}, {plot.region}
            </p>
          </div>
          <button
            type="button"
            aria-label={tr("Back to the plot list")}
            onClick={onBack}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasTwin && (
            <Button asChild size="sm">
              <Link href={`/twin?plot=${plot.id}`}>
                <Box /> {tr("Open 3D twin")}
              </Link>
            </Button>
          )}
          <Button asChild size="sm" variant="outline">
            <a
              href={`https://www.openstreetmap.org/?mlat=${String(coordinates[1])}&mlon=${String(coordinates[0])}#map=17/${String(coordinates[1])}/${String(coordinates[0])}`}
              target="_blank"
              rel="noreferrer"
            >
              {tr("Open in OpenStreetMap")}
            </a>
          </Button>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">{tr("Location (from the survey)")}</dt>
            <dd className="font-mono text-xs">
              {coordinates[1].toFixed(5)} N, {coordinates[0].toFixed(5)} E
            </dd>
          </div>
        </dl>
        {estimate === null ? (
          <p className="text-xs text-muted-foreground">
            {tr("No estimate: stand age or tidal position was not recorded for this plot.")}
          </p>
        ) : (
          <div className="space-y-2 border-t pt-3">
            <p className="text-xs text-muted-foreground">{tr("Lower bound")}</p>
            <p className="text-2xl font-bold">{whole(estimate.lower)}</p>
            <Split
              estimate={estimate.point}
              lower={estimate.lower}
              label={tr("Conservative share")}
            />
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {tr("The structure index describes tree size. It is not a carbon amount.")}
        </p>
      </div>
    </div>
  );
}
