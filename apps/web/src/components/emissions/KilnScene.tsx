"use client";

import { KILN_LABEL, SOURCES, type Kiln } from "@carbon-iq/simulator/emissions";
import { SceneControls } from "./SceneControls";
import { useEffect, useRef, useState } from "react";
import { useSceneLabels } from "./use-scene-labels";
import { BasisBadge } from "@/components/site/bits";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { KilnView, LabelId } from "@/lib/emissions3d/scene";
import { LAYOUT, PARTICLES_WHERE, type Size } from "@/lib/emissions3d/sizes";
import { useTr } from "@/components/i18n/tr-provider";
import type { Tr } from "@/lib/messages/workspace";

/** What each label in the view says. */
function labelText(tr: Tr, id: LabelId, kiln: Kiln): string {
  const layout = LAYOUT[kiln];
  switch (id) {
    case "chimney":
      return layout.chimney.feet === null
        ? tr("Chimney (height drawn)")
        : tr("Chimney, {chimney}", {
            chimney: tr("{ft} ft ({m} m)", {
              ft: layout.chimney.feet.toLocaleString("en"),
              m: layout.chimney.metres.toFixed(1),
            }),
          });
    case "plume":
      return tr("Smoke: a picture, not a model");
    case "holes":
      return tr("Coal fed through holes in the top");
    case "fan":
      return tr("Induced-draught fan");
    case "roof":
      return tr("Roof, so it fires in the rains");
    case "cars":
      return tr("Kiln cars carry bricks through");
    case "hacks":
      return tr("Green bricks drying in the sun");
    case "stacks":
      return tr("Fired bricks");
    case "coal":
      return tr("Coal");
  }
}

function measure(name: string, size: Size, tr: Tr): string {
  if (size.feet === null) return tr("{name} drawn", { name: tr(name) });
  return tr("{name} {ft} ft ({m} m)", {
    name: tr(name),
    ft: size.feet.toLocaleString("en"),
    m: size.metres.toFixed(1),
  });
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
  const tr = useTr();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<KilnView | null>(null);
  const { tags, onFrame } = useSceneLabels<LabelId>();
  const [status, setStatus] = useState<Status>("waiting");
  const [labels, setLabels] = useState(true);
  const state = useRef({ kiln, bricks, tonnes });
  useEffect(() => {
    state.current = { kiln, bricks, tonnes };
  }, [kiln, bricks, tonnes]);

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
          <strong className="text-base">
            {tr("{v}, drawn in 3D", { v: tr(KILN_LABEL[kiln]) })}
          </strong>
          <BasisBadge basis="Drawn" />
        </div>
        <SceneControls
          mode="close"
          ready={status === "ready"}
          labels={labels}
          onToggle={() => {
            setLabels((v) => !v);
          }}
          onView={() => view.current?.closeUp()}
          onReset={() => view.current?.frame()}
        />
      </div>

      <div className="relative h-[420px] overflow-hidden bg-[#a9aca8] sm:h-[500px]">
        <div
          ref={host}
          className="absolute inset-0 [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:outline-none"
          role="img"
          aria-label={tr(
            "Drawn three-dimensional view of a {v} in a brickfield. Drag to turn it, scroll or pinch to zoom.",
            { v: tr(KILN_LABEL[kiln]).toLowerCase() },
          )}
        />
        {status !== "ready" && (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-neutral-900">
            {status === "failed"
              ? tr(
                  "The 3D view could not start in this browser. The figures below do not depend on it.",
                )
              : tr("Building the kiln")}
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
                <div className="translate-x-[var(--caption-offset)] rounded-md border border-white/25 bg-neutral-950/65 px-2 py-1 text-xs whitespace-nowrap text-white shadow-sm backdrop-blur">
                  {labelText(tr, id, kiln)}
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
          {layout.length.where === null ? (
            tr("No source at hand sizes a tunnel kiln in Bangladesh, so every size is drawn. ")
          ) : (
            <>
              {tr("Sizes from")}{" "}
              <a href={wb.url} target="_blank" rel="noreferrer" className="text-primary underline">
                {tr("World Bank (2011)")}
              </a>
              : {measure("length", layout.length, tr)}, {measure("width", layout.width, tr)},{" "}
              {measure("chimney", layout.chimney, tr)} ({tr(layout.length.section ?? "")}
              {layout.chimney.section !== null && layout.chimney.section !== layout.length.section
                ? tr("; chimney, {section}", { section: tr(layout.chimney.section) })
                : ""}
              ).{" "}
            </>
          )}
          {kiln === "hhk" &&
            tr(
              "The report sizes the gas-fired Hoffman kiln, 300 to 400 ft long, not the hybrid one, so the hall takes the middle of that range; it says the hybrid kiln needs no tall chimney (section 4.4). ",
            )}
          {layout.roofed
            ? tr("The roof, the yard and the countryside are drawn.")
            : tr(
                "Trench widths, wall heights, the stoking holes, the yard and the countryside are drawn.",
              )}
        </p>
        <p>
          {tr(
            "The smoke is a picture, not a model. How much is drawn follows the kiln's simulated emission above; how dark it is follows the particle figures in",
          )}{" "}
          <a href={roadmap.url} target="_blank" rel="noreferrer" className="text-primary underline">
            {tr("the Brick Sector Roadmap")}
          </a>{" "}
          {tr(
            "({v}). Carbon dioxide itself cannot be seen, and where the smoke goes is not worked out.",
            { v: tr(PARTICLES_WHERE.split(": ")[1] ?? "") },
          )}
        </p>
      </div>
    </Card>
  );
}
