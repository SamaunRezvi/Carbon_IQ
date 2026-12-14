"use client";

import { FUEL_LABEL, SOURCES, combustionFactors, type Fuel } from "@carbon-iq/simulator/emissions";
import { RotateCcw, Tags } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BasisBadge } from "@/components/site/bits";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { BoilerLabel, BoilerOnScreen, BoilerView } from "@/lib/emissions3d/boiler";
import { fuelTonnes } from "@/lib/emissions3d/sizes";
import { useTr } from "@/components/i18n/tr-provider";
import type { Tr } from "@/lib/messages/workspace";

type Status = "waiting" | "loading" | "ready" | "failed";

const IDS: readonly BoilerLabel[] = ["stack", "plume", "boiler", "fuel", "steam", "factory"];

const STORE: Record<Fuel, string> = {
  "natural-gas": "Gas regulating and metering station",
  diesel: "Diesel storage tank",
  "furnace-oil": "Furnace oil tanks",
  coal: "Coal store",
};

function labelText(tr: Tr, id: BoilerLabel, fuel: Fuel): string {
  switch (id) {
    case "stack":
      return tr("Stack (height drawn)");
    case "plume":
      return tr("Smoke: a picture, not a model");
    case "boiler":
      return tr("Shell boiler (drawn)");
    case "fuel":
      return tr(STORE[fuel]);
    case "steam":
      return tr("Steam to the factory");
    case "factory":
      return tr("Factory");
  }
}

const whole = (n: number): string =>
  n >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(1);

/**
 * The factory boiler drawn in 3D beside the simulator, with the store of the chosen fuel. It
 * loads three.js only when it scrolls near, and redraws when the fuel or the result change.
 */
export function BoilerScene({
  fuel,
  gigajoules,
  tonnes,
}: {
  readonly fuel: Fuel;
  /** Fuel energy burned in a year, GJ at net calorific value, as entered. */
  readonly gigajoules: number;
  /** The boiler's simulated emission, t CO2e a year; 0 when the inputs do not run. */
  readonly tonnes: number;
}) {
  const tr = useTr();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<BoilerView | null>(null);
  const tags = useRef<Map<BoilerLabel, HTMLDivElement>>(new Map());
  const [status, setStatus] = useState<Status>("waiting");
  const [labels, setLabels] = useState(true);
  const state = useRef({ fuel, tonnes });
  useEffect(() => {
    state.current = { fuel, tonnes };
  }, [fuel, tonnes]);

  const onFrame = useCallback((points: readonly BoilerOnScreen[]) => {
    const seen = new Set<BoilerLabel>();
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
        Promise.all([import("@/lib/emissions3d/boiler"), import("@/lib/emissions3d/assets")])
          .then(async ([{ createBoilerView }, { loadKilnAssets }]) => {
            const assets = await loadKilnAssets();
            if (life.cancelled) return;
            view.current = createBoilerView(element, {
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

  useEffect(() => {
    if (status !== "ready") return;
    const wait = window.setTimeout(() => {
      view.current?.show({ fuel, tonnes });
    }, 250);
    return () => {
      window.clearTimeout(wait);
    };
  }, [fuel, tonnes, status]);

  const ncv = combustionFactors(fuel).ncv;
  const fuelPerYear = fuelTonnes(gigajoules, ncv.value);
  const energy = SOURCES[ncv.source];

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-base">
            {tr("Boiler on {v}, drawn in 3D", { v: FUEL_LABEL[fuel].toLowerCase() })}
          </strong>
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
            <Tags className="h-4 w-4" /> {tr("Labels")}
          </button>
          <button
            type="button"
            disabled={status !== "ready"}
            onClick={() => view.current?.frame()}
            className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-muted disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" /> {tr("Reset view")}
          </button>
        </div>
      </div>

      <div className="relative h-[420px] overflow-hidden bg-[#a9aca8] sm:h-[500px]">
        <div
          ref={host}
          className="absolute inset-0 [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:outline-none"
          role="img"
          aria-label={tr(
            "Drawn three-dimensional view of a factory boiler house burning {v}. Drag to turn it, scroll or pinch to zoom.",
            { v: FUEL_LABEL[fuel].toLowerCase() },
          )}
        />
        {status !== "ready" && (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-neutral-900">
            {status === "failed"
              ? tr(
                  "The 3D view could not start in this browser. The figures below do not depend on it.",
                )
              : tr("Building the boiler house")}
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
                  {labelText(tr, id, fuel)}
                </div>
                <div className="mx-auto h-3 w-px bg-white/80" />
                <div className="mx-auto -mt-px h-1.5 w-1.5 rounded-full bg-white" />
              </div>
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2">
          <Badge variant="outline" className="border-white/40 bg-black/45 text-white backdrop-blur">
            {tr("Drag to turn, scroll or pinch to zoom")}
          </Badge>
        </div>
      </div>

      <div className="space-y-2 px-5 py-4 text-xs text-muted-foreground">
        <p>
          {tr(
            "No source at hand sizes a factory boiler in Bangladesh, so the boiler house, the boiler, the stack, the fuel store, the factory and the countryside are drawn. The fuel store shows the kind of fuel chosen, not how much is kept.",
          )}{" "}
          {fuelPerYear > 0 && (
            <>
              {" "}
              {tr("The energy entered is about {fuelPerYear} t of {v}", {
                fuelPerYear: whole(fuelPerYear),
                v: FUEL_LABEL[fuel].toLowerCase(),
              })}{" "}
              {tr("a year, at the net calorific value of {value} GJ a tonne in the", {
                value: ncv.value,
              })}{" "}
              <a
                href={energy.url}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline"
              >
                {tr("2006 IPCC Guidelines")}
              </a>{" "}
              ({ncv.where}).
            </>
          )}
        </p>
        <p>
          {tr(
            "The smoke is a picture, not a model. How much is drawn follows the boiler's simulated emission above; its shade is drawn the same for every fuel, because no source at hand gives one, so it does not show soot or particles. Carbon dioxide itself cannot be seen, and where the smoke goes is not worked out.",
          )}
        </p>
      </div>
    </Card>
  );
}
