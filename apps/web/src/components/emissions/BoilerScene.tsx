"use client";

import { FUEL_LABEL, SOURCES, combustionFactors, type Fuel } from "@carbon-iq/simulator/emissions";
import { SceneControls } from "./SceneControls";
import { useEffect, useRef, useState } from "react";
import { useSceneLabels } from "./use-scene-labels";
import { BasisBadge } from "@/components/site/bits";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { BoilerLabel, BoilerView } from "@/lib/emissions3d/boiler";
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
  const { tags, onFrame } = useSceneLabels<BoilerLabel>();
  const [status, setStatus] = useState<Status>("waiting");
  const [labels, setLabels] = useState(true);
  const state = useRef({ fuel, tonnes });
  useEffect(() => {
    state.current = { fuel, tonnes };
  }, [fuel, tonnes]);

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
        <SceneControls
          capture={() => view.current?.snapshot()}
          filename="boiler"
          mode="full"
          ready={status === "ready"}
          labels={labels}
          onToggle={() => {
            setLabels((v) => !v);
          }}
          onView={() => view.current?.overview()}
          onReset={() => view.current?.frame()}
        />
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
                <div className="translate-x-[var(--caption-offset)] rounded-md border border-white/25 bg-neutral-950/65 px-2 py-1 text-xs whitespace-nowrap text-white shadow-sm backdrop-blur">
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
