"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  type LngLatBoundsLike,
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";
import { useEffect, useRef } from "react";
import type { PlotCollection, PlotProperties } from "../lib/plots";

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const LAYER = "plots";
const WORKER_URL = "/vendor/maplibre/maplibre-gl-worker.mjs";
export const STAND_COLOUR = { plantation: "#1f5c46", reference: "#b4530a" } as const;

function boundsOf(collection: PlotCollection): LngLatBoundsLike {
  const lons = collection.features.map((f) => f.geometry.coordinates[0]);
  const lats = collection.features.map((f) => f.geometry.coordinates[1]);
  return [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)],
  ];
}

function popupContent(p: PlotProperties): HTMLElement {
  const root = document.createElement("div");
  root.className = "popup";
  const title = document.createElement("strong");
  title.textContent = `${p.site}, ${p.id}`;
  root.append(title);
  const rows: [string, string][] = [
    ["Stand", p.stand === "plantation" ? "Plantation" : "Reference (Sundarbans)"],
    ["Position", p.position ?? "not recorded"],
    ["Stand age", p.ageYears === null ? "not recorded" : `${String(p.ageYears)} years`],
    ["Trees measured", String(p.trees)],
    ["Structure index", `${Math.round(p.structureIndex).toLocaleString("en")} cm² m`],
  ];
  for (const [label, value] of rows) {
    const line = document.createElement("div");
    line.textContent = `${label}: ${value}`;
    root.append(line);
  }
  const note = document.createElement("small");
  note.textContent = "The index describes tree size. It is not a carbon amount.";
  root.append(note);
  return root;
}

interface Props {
  readonly plots: PlotCollection;
  /** Show only this site, or every site when null. */
  readonly site: string | null;
}

export function PlotMap({ plots, site }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const siteRef = useRef(site);
  siteRef.current = site;

  useEffect(() => {
    if (container.current === null) return;
    setWorkerUrl(WORKER_URL);
    const instance = new MapLibreMap({
      container: container.current,
      style: STYLE_URL,
      bounds: boundsOf(plots),
      fitBoundsOptions: { padding: 56 },
      attributionControl: {
        compact: true,
        customAttribution:
          '<a href="https://doi.org/10.6084/m9.figshare.22226563">Uddin and Lovelock 2023, CC BY 4.0</a>',
      },
    });
    map.current = instance;
    instance.addControl(new NavigationControl({ showCompass: false }), "top-right");

    instance.on("load", () => {
      instance.addSource(LAYER, { type: "geojson", data: plots });
      instance.addLayer({
        id: LAYER,
        type: "circle",
        source: LAYER,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 3, 12, 7, 16, 10],
          "circle-color": [
            "match",
            ["get", "stand"],
            "reference",
            STAND_COLOUR.reference,
            STAND_COLOUR.plantation,
          ],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.5,
        },
      });
      if (siteRef.current !== null) {
        instance.setFilter(LAYER, ["==", ["get", "site"], siteRef.current]);
      }
    });

    instance.on("click", LAYER, (event) => {
      const feature = event.features?.[0];
      if (feature?.geometry.type !== "Point") return;
      const [lon, lat] = feature.geometry.coordinates;
      if (lon === undefined || lat === undefined) return;
      new Popup({ offset: 10 })
        .setLngLat([lon, lat])
        .setDOMContent(popupContent(feature.properties as unknown as PlotProperties))
        .addTo(instance);
    });
    instance.on("mouseenter", LAYER, () => {
      instance.getCanvas().style.cursor = "pointer";
    });
    instance.on("mouseleave", LAYER, () => {
      instance.getCanvas().style.cursor = "";
    });

    return () => {
      instance.remove();
      map.current = null;
    };
  }, [plots]);

  useEffect(() => {
    const instance = map.current;
    if (instance?.getLayer(LAYER) === undefined) return;
    instance.setFilter(LAYER, site === null ? null : ["==", ["get", "site"], site]);
    const shown =
      site === null
        ? plots
        : { ...plots, features: plots.features.filter((f) => f.properties.site === site) };
    instance.fitBounds(boundsOf(shown), { padding: 56, maxZoom: 15 });
  }, [site, plots]);

  return <div ref={container} className="map" role="region" aria-label="Map of surveyed plots" />;
}
