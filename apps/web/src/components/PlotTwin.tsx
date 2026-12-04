"use client";

import { useEffect, useRef, useState } from "react";
import type { Twin, TwinTree } from "../lib/twin/scene";

interface Props {
  readonly plotId: string;
  readonly trees: readonly TwinTree[];
  readonly context: readonly TwinTree[];
  readonly position: string | null;
}

const IDLE = "Point at a tree to read its measurements.";

export function PlotTwin({ plotId, trees, context, position }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const twin = useRef<Twin | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [hover, setHover] = useState(IDLE);
  const [showContext, setShowContext] = useState(true);

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    const life = { cancelled: false };
    setStatus("loading");

    // Three.js loads only on this page, after the rest of it is visible.
    import("../lib/twin/scene")
      .then(({ createTwin }) => {
        if (life.cancelled) return;
        twin.current = createTwin(element, {
          plotId,
          trees,
          context,
          position,
          onHover: (text) => {
            setHover(text ?? IDLE);
          },
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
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
  }, [plotId, trees, context, position]);

  useEffect(() => {
    twin.current?.setContext(showContext);
  }, [showContext, status]);

  return (
    <div>
      <div
        ref={host}
        className="twin"
        role="img"
        aria-label={`Three-dimensional view of the ${String(trees.length)} measured trees of plot ${plotId}`}
      >
        {status === "loading" && <p className="twin-note">Building the plot</p>}
        {status === "failed" && (
          <p className="twin-note">
            The 3D view could not start in this browser. The table below has the same data.
          </p>
        )}
      </div>
      <p className="twin-bar">
        <span aria-live="polite">{hover}</span>
        {context.length > 0 && (
          <label>
            <input
              type="checkbox"
              checked={showContext}
              onChange={(e) => {
                setShowContext(e.target.checked);
              }}
            />{" "}
            Show {context.length} trees from other plots of this site
          </label>
        )}
      </p>
    </div>
  );
}
