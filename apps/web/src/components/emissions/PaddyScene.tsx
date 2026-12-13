"use client";

import {
  SOURCES,
  WATER_LABEL,
  type Amendment,
  type WaterRegime,
} from "@carbon-iq/simulator/emissions";
import { Pause, Play, RotateCcw, Tags } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BasisBadge } from "@/components/site/bits";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { PaddyLabel, PaddyOnScreen, PaddyState, PaddyView } from "@/lib/emissions3d/paddy";
import { MAX_DRAWN_HA, REGIME_NOTE, REGIME_WHERE, waterAt } from "@/lib/emissions3d/season";

type Status = "waiting" | "loading" | "ready" | "failed";

const IDS: readonly PaddyLabel[] = ["water", "bubbles", "tube", "pump", "heap", "field"];

function labelText(id: PaddyLabel, state: PaddyState): string {
  const season = state.days > 0 ? state.day / state.days : 0;
  const water = waterAt(state.water, season);
  switch (id) {
    case "field":
      return state.hectares > MAX_DRAWN_HA
        ? `Field drawn as ${String(MAX_DRAWN_HA)} ha`
        : `Field, ${String(state.hectares)} ha`;
    case "water":
      if (water.ground === "cracked") return "Dry and cracked";
      if (water.depth <= 0) return "Drained";
      return `Standing water, ${String(Math.round(water.depth * 100))} cm (drawn)`;
    case "bubbles":
      return "Bubbles: a picture of methane, not a model";
    case "pump":
      return "Shallow tube well and pump";
    case "tube":
      return "Field water tube for wetting and drying";
    case "heap":
      return "Organic matter added";
  }
}

/**
 * The rice field drawn in 3D beside the simulator, on a chosen day of the season. It loads
 * three.js only when it scrolls near, and redraws when the inputs, the result or the day change.
 */
export function PaddyScene({
  hectares,
  days,
  water,
  amendment,
  amendmentTonnes,
  tonnes,
}: {
  readonly hectares: number;
  readonly days: number;
  readonly water: WaterRegime;
  readonly amendment: Amendment | "none";
  readonly amendmentTonnes: number;
  /** The paddy's simulated emission, t CO2e a year; 0 when the inputs do not run. */
  readonly tonnes: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<PaddyView | null>(null);
  const tags = useRef<Map<PaddyLabel, HTMLDivElement>>(new Map());
  const [status, setStatus] = useState<Status>("waiting");
  const [labels, setLabels] = useState(true);
  const [fraction, setFraction] = useState(0.25);
  const [playing, setPlaying] = useState(false);
  const [still, setStill] = useState(false);
  const season = Math.max(days, 1);
  const day = Math.round(fraction * season);
  const current: PaddyState = {
    hectares,
    days: season,
    water,
    amendment,
    amendmentTonnes,
    tonnes,
    day,
  };
  const state = useRef(current);
  useEffect(() => {
    state.current = current;
  });

  useEffect(() => {
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const onFrame = useCallback((points: readonly PaddyOnScreen[]) => {
    const seen = new Set<PaddyLabel>();
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (const p of points) {
      const tag = tags.current.get(p.id);
      if (tag === undefined) continue;
      seen.add(p.id);
      const w = tag.offsetWidth || 160;
      const h = tag.offsetHeight || 40;
      const box = { x: p.x - w / 2, y: p.y - h, w, h };
      const clash = placed.some(
        (o) => box.x < o.x + o.w && o.x < box.x + box.w && box.y < o.y + o.h && o.y < box.y + box.h,
      );
      const shown = p.shown && !clash && box.y > 4;
      if (shown) placed.push(box);
      tag.style.visibility = shown ? "visible" : "hidden";
      tag.style.transform = `translate(${String(Math.round(p.x))}px, ${String(Math.round(p.y))}px)`;
    }
    for (const [id, tag] of tags.current) if (!seen.has(id)) tag.style.visibility = "hidden";
  }, []);

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    const life = { cancelled: false };
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        near.disconnect();
        setStatus("loading");
        const light =
          window.matchMedia("(pointer: coarse)").matches || navigator.hardwareConcurrency <= 4;
        Promise.all([import("@/lib/emissions3d/paddy"), import("@/lib/emissions3d/assets")])
          .then(async ([{ createPaddyView }, { loadPaddyAssets }]) => {
            const assets = await loadPaddyAssets();
            if (life.cancelled) return;
            view.current = createPaddyView(element, {
              assets,
              light,
              reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
              onFrame,
            });
            view.current.show(state.current);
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
  }, [onFrame]);

  // Typing a number should not rebuild the fields on every key; the day slider redraws at once.
  useEffect(() => {
    if (status !== "ready") return;
    const wait = window.setTimeout(() => {
      view.current?.show(state.current);
    }, 200);
    return () => {
      window.clearTimeout(wait);
    };
  }, [hectares, season, water, amendment, amendmentTonnes, tonnes, day, status]);

  // Playing walks through the season, about twelve seconds from planting to harvest.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setFraction((f) => {
        if (f >= 1) {
          setPlaying(false);
          return 1;
        }
        return Math.min(1, f + 0.02);
      });
    }, 250);
    return () => {
      window.clearInterval(timer);
    };
  }, [playing]);

  const ipcc = SOURCES["ipcc2019-cropland"];

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-base">{WATER_LABEL[water]}, drawn in 3D</strong>
          <BasisBadge basis="Drawn" />
        </div>
        <div className="flex overflow-hidden rounded-lg border bg-background text-sm shadow-sm">
          <button
            type="button"
            aria-pressed={labels}
            onClick={() => {
              setLabels((v) => !v);
            }}
            className={cn(
              "flex items-center gap-1.5 border-r px-3 py-1.5",
              labels ? "bg-primary text-primary-foreground" : "hover:bg-muted",
            )}
          >
            <Tags className="h-4 w-4" />
            Labels
          </button>
          <button
            type="button"
            disabled={status !== "ready"}
            onClick={() => view.current?.frame()}
            className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-muted disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset view
          </button>
        </div>
      </div>

      <div className="relative h-[420px] overflow-hidden bg-[#a9aca8] sm:h-[500px]">
        <div
          ref={host}
          className="absolute inset-0 [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:outline-none"
          role="img"
          aria-label={`Drawn three-dimensional view of a rice field, ${WATER_LABEL[water].toLowerCase()}, on day ${String(day)} of ${String(season)}. Drag to turn it, scroll or pinch to zoom.`}
        />
        {status !== "ready" && (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-neutral-900">
            {status === "failed"
              ? "The 3D view could not start in this browser. The figures below do not depend on it."
              : "Planting the field"}
          </p>
        )}
        <div className={cn("contents", (!labels || status !== "ready") && "hidden")}>
          {IDS.map((id) => (
            <div
              key={id}
              ref={(el) => {
                if (el === null) tags.current.delete(id);
                else tags.current.set(id, el);
              }}
              className="pointer-events-none absolute top-0 left-0"
              style={{ visibility: "hidden" }}
            >
              <div className="-translate-x-1/2 -translate-y-full pb-1">
                <div className="rounded-md border border-white/30 bg-black/55 px-2 py-1 text-xs whitespace-nowrap text-white backdrop-blur">
                  {labelText(id, current)}
                </div>
                <div className="mx-auto h-3 w-px bg-white/80" />
                <div className="mx-auto -mt-px h-1.5 w-1.5 rounded-full bg-white" />
              </div>
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2">
          <Badge variant="outline" className="border-white/40 bg-black/45 text-white backdrop-blur">
            Drag to turn, scroll or pinch to zoom
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t px-5 py-3 text-sm">
        {!still && (
          <button
            type="button"
            disabled={status !== "ready"}
            onClick={() => {
              if (!playing && fraction >= 1) setFraction(0);
              setPlaying((v) => !v);
            }}
            className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 hover:bg-muted disabled:opacity-50"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? "Pause" : "Play the season"}
          </button>
        )}
        <label htmlFor="paddy-day" className="whitespace-nowrap">
          Day {day} of {season}
        </label>
        <input
          id="paddy-day"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={fraction}
          onChange={(e) => {
            setPlaying(false);
            setFraction(Number(e.target.value));
          }}
          className="min-w-40 flex-1 accent-primary"
        />
      </div>

      <div className="space-y-2 px-5 py-4 text-xs text-muted-foreground">
        <p>
          Water follows the definition of this regime in the{" "}
          <a href={ipcc.url} target="_blank" rel="noreferrer" className="text-primary underline">
            {REGIME_WHERE}
          </a>
          : &ldquo;{REGIME_NOTE[water]}&rdquo; The depths, the dates of drainage, how the plants
          grow, the neighbouring fields and the countryside are drawn.
          {hectares > MAX_DRAWN_HA &&
            ` Fields over ${String(MAX_DRAWN_HA)} ha are drawn as ${String(MAX_DRAWN_HA)} ha.`}
        </p>
        <p>
          The bubbles are a picture, not a model: methane itself cannot be seen. How many are drawn
          follows the simulated methane per hectare and day above, against the IPCC baseline of a
          continuously flooded field with no organic matter added.
        </p>
      </div>
    </Card>
  );
}
