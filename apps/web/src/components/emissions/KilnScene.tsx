"use client";

import { KILN_LABEL, SOURCES, type Kiln } from "@carbon-iq/simulator/emissions";
import { RotateCcw, Tags } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BasisBadge } from "@/components/site/bits";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { KilnView, LabelId, OnScreen } from "@/lib/emissions3d/scene";
import { LAYOUT, PARTICLES_WHERE, sizeText, type Size } from "@/lib/emissions3d/sizes";

/** What each label in the view says. */
function labelText(id: LabelId, kiln: Kiln): string {
  const layout = LAYOUT[kiln];
  switch (id) {
    case "chimney":
      return layout.chimney.feet === null
        ? "Chimney (height drawn)"
        : `Chimney, ${sizeText(layout.chimney)}`;
    case "plume":
      return "Smoke: a picture, not a model";
    case "holes":
      return "Coal fed through holes in the top";
    case "fan":
      return "Induced-draught fan";
    case "roof":
      return "Roof, so it fires in the rains";
    case "cars":
      return "Kiln cars carry bricks through";
    case "hacks":
      return "Green bricks drying in the sun";
    case "stacks":
      return "Fired bricks";
    case "coal":
      return "Coal";
  }
}

function measure(name: string, size: Size): string {
  return size.feet === null ? `${name} drawn` : `${name} ${sizeText(size)}`;
}

type Status = "waiting" | "loading" | "ready" | "failed";

/**
 * The chosen kiln drawn in 3D beside the simulator. It loads three.js only when it scrolls near,
 * and redraws when the kiln, the bricks or the simulated emission change.
 */
export function KilnScene({
  kiln,
  bricks,
  tonnes,
}: {
  readonly kiln: Kiln;
  readonly bricks: number;
  /** The kiln's simulated emission, t CO2e a year; 0 when the inputs do not run. */
  readonly tonnes: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<KilnView | null>(null);
  const tags = useRef<Map<LabelId, HTMLDivElement>>(new Map());
  const [status, setStatus] = useState<Status>("waiting");
  const [labels, setLabels] = useState(true);
  const state = useRef({ kiln, bricks, tonnes });
  useEffect(() => {
    state.current = { kiln, bricks, tonnes };
  }, [kiln, bricks, tonnes]);

  const onFrame = useCallback((points: readonly OnScreen[]) => {
    const seen = new Set<LabelId>();
    // Labels come in order of importance; one that would cover an earlier one is hidden.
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
      // A label whose top would leave the frame is not shown cut off.
      const shown = p.shown && !clash && box.y > 4;
      if (shown) placed.push(box);
      tag.style.visibility = shown ? "visible" : "hidden";
      tag.style.transform = `translate(${String(Math.round(p.x))}px, ${String(Math.round(p.y))}px)`;
    }
    for (const [id, tag] of tags.current) if (!seen.has(id)) tag.style.visibility = "hidden";
  }, []);

  // Start only when the view comes near the screen: three.js and the textures are large.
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
        Promise.all([import("@/lib/emissions3d/scene"), import("@/lib/emissions3d/assets")])
          .then(async ([{ createKilnView }, { loadKilnAssets }]) => {
            const assets = await loadKilnAssets();
            if (life.cancelled) return;
            view.current = createKilnView(element, {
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

  // Typing a number of bricks should not rebuild the yard on every key.
  useEffect(() => {
    if (status !== "ready") return;
    const wait = window.setTimeout(() => {
      view.current?.show({ kiln, bricks, tonnes });
    }, 250);
    return () => {
      window.clearTimeout(wait);
    };
  }, [kiln, bricks, tonnes, status]);

  const layout = LAYOUT[kiln];
  const ids: readonly LabelId[] = [
    "chimney",
    "plume",
    "holes",
    "fan",
    "roof",
    "cars",
    "hacks",
    "stacks",
    "coal",
  ];
  const wb = SOURCES["worldbank2011-brick"];
  const roadmap = SOURCES["ccac2019-brick"];

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-base">{KILN_LABEL[kiln]}, drawn in 3D</strong>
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
          aria-label={`Drawn three-dimensional view of a ${KILN_LABEL[kiln].toLowerCase()} in a brickfield. Drag to turn it, scroll or pinch to zoom.`}
        />
        {status !== "ready" && (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-neutral-900">
            {status === "failed"
              ? "The 3D view could not start in this browser. The figures below do not depend on it."
              : "Building the kiln"}
          </p>
        )}
        <div className={cn("contents", (!labels || status !== "ready") && "hidden")}>
          {ids.map((id) => (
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
                  {labelText(id, kiln)}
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

      <div className="space-y-2 px-5 py-4 text-xs text-muted-foreground">
        <p>
          {layout.length.where === null ? (
            "No source at hand sizes a tunnel kiln in Bangladesh, so every size is drawn. "
          ) : (
            <>
              Sizes from{" "}
              <a href={wb.url} target="_blank" rel="noreferrer" className="text-primary underline">
                World Bank (2011)
              </a>
              : {measure("length", layout.length)}, {measure("width", layout.width)},{" "}
              {measure("chimney", layout.chimney)} ({layout.length.section}
              {layout.chimney.section !== null && layout.chimney.section !== layout.length.section
                ? `; chimney, ${layout.chimney.section}`
                : ""}
              ).{" "}
            </>
          )}
          {kiln === "hhk" &&
            "The report sizes the gas-fired Hoffman kiln, 300 to 400 ft long, not the hybrid one, so the hall takes the middle of that range; it says the hybrid kiln needs no tall chimney (section 4.4). "}
          {layout.roofed
            ? "The roof, the yard and the countryside are drawn."
            : "Trench widths, wall heights, the stoking holes, the yard and the countryside are drawn."}
        </p>
        <p>
          The smoke is a picture, not a model. How much is drawn follows the kiln&apos;s simulated
          emission above; how dark it is follows the particle figures in{" "}
          <a href={roadmap.url} target="_blank" rel="noreferrer" className="text-primary underline">
            the Brick Sector Roadmap
          </a>{" "}
          ({PARTICLES_WHERE.split(": ")[1]}). Carbon dioxide itself cannot be seen, and where the
          smoke goes is not worked out.
        </p>
      </div>
    </Card>
  );
}
