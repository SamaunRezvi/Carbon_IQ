"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CoreLayer, CoreView } from "@/lib/twin/soil-core";
import { useTr } from "@/components/i18n/tr-provider";

/** The soil core of a subplot in 3D, loaded only when the panel comes near the screen. */
export function SoilCore3D({
  layers,
  bulkDensityRange,
  label,
}: {
  readonly layers: readonly CoreLayer[];
  readonly bulkDensityRange: readonly [number, number];
  readonly label: string;
}) {
  const tr = useTr();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<CoreView | null>(null);
  const [status, setStatus] = useState<"idle" | "ready" | "failed">("idle");
  // The arrays are rebuilt on every render, so the scene is keyed on what they hold.
  const signature = JSON.stringify([layers, bulkDensityRange, label]);

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    const life = { cancelled: false };
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        near.disconnect();
        import("@/lib/twin/soil-core")
          .then(({ createSoilCoreView }) => {
            if (life.cancelled) return;
            const [coreLayers, range, text] = JSON.parse(signature) as [
              CoreLayer[],
              [number, number],
              string,
            ];
            view.current = createSoilCoreView(element, {
              layers: coreLayers,
              bulkDensityRange: range,
              label: text,
            });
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
  }, [signature]);

  return (
    <figure className="flex flex-col gap-2">
      <div className="relative h-[325px] w-full overflow-hidden rounded-md border bg-muted/30">
        <div ref={host} className="absolute inset-0 text-muted-foreground" />
        {status === "failed" && (
          <p className="absolute inset-0 flex items-center p-4 text-center text-xs text-muted-foreground">
            {tr(
              "The 3D core needs WebGL, which this browser did not start. The drawn column shows the same layers.",
            )}
          </p>
        )}
        {status === "ready" && (
          <button
            type="button"
            onClick={() => view.current?.reset()}
            className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md border bg-background/90 px-2 py-1 text-xs shadow-sm hover:bg-muted"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {tr("Reset view")}
          </button>
        )}
      </div>
      <figcaption className="text-xs text-muted-foreground">
        {tr(
          "The core in its open-faced gouge auger, as the paper describes taking it. Depth to scale; width widened so the layers show. Drag to turn, scroll or pinch to zoom.",
        )}
      </figcaption>
    </figure>
  );
}
