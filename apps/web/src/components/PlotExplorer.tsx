"use client";

import { useMemo, useState } from "react";
import { type PlotCollection, summarizeSites } from "../lib/plots";
import { PlotMap, STAND_COLOUR } from "./PlotMap";

export function PlotExplorer({ plots }: { readonly plots: PlotCollection }) {
  const [site, setSite] = useState<string | null>(null);
  const sites = useMemo(() => summarizeSites(plots), [plots]);

  return (
    <div className="explorer">
      <aside className="sidebar">
        <h1>Surveyed plots</h1>
        <p className="muted">
          Each point is one surveyed subplot from a published dataset. Click a point for its record.
        </p>
        <ul className="legend">
          <li>
            <span className="dot" style={{ background: STAND_COLOUR.plantation }} /> Plantation
          </li>
          <li>
            <span className="dot" style={{ background: STAND_COLOUR.reference }} /> Reference
            (Sundarbans)
          </li>
        </ul>
        <ul className="sites">
          <li>
            <button
              type="button"
              aria-pressed={site === null}
              onClick={() => {
                setSite(null);
              }}
            >
              <span>All sites</span>
              <span>{plots.features.length}</span>
            </button>
          </li>
          {sites.map((s) => (
            <li key={s.site}>
              <button
                type="button"
                aria-pressed={site === s.site}
                onClick={() => {
                  setSite(s.site);
                }}
              >
                <span>
                  {s.site}
                  <small>{s.region}</small>
                </span>
                <span>{s.count}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="muted source">
          Data: Uddin and Lovelock, Figshare, 2023 (CC BY 4.0). Base map: OpenStreetMap
          contributors, served by OpenFreeMap.
        </p>
      </aside>
      <PlotMap plots={plots} site={site} />
    </div>
  );
}
