"""Per-plot estimates and per-site reliability, computed from the exported plot file.

Run with `python -m carbon_iq_model.report <plots.json> <estimates.json>`. Only plantation
subplots with a known age and tidal position are modelled.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np

from carbon_iq_model.conformal import haircut, lower_bound_from_log1p
from carbon_iq_model.estimator import forest_fit_predict
from carbon_iq_model.validation import calibrated_bounds

POSITIONS = {"Landward": 0, "Middle": 1, "Seaside": 2}
TARGET = "Stand structure index in cm2 m. It describes tree size and is not a carbon amount."
MODEL = "Random forest on stand age, tidal position, latitude and longitude."


def _modelled(collection: dict[str, Any]) -> list[dict[str, Any]]:
    rows = []
    for feature in collection["features"]:
        p = feature["properties"]
        lon, lat = feature["geometry"]["coordinates"]
        if p["stand"] != "plantation" or p["ageYears"] is None or p["position"] not in POSITIONS:
            continue
        rows.append(
            {
                "id": p["id"],
                "site": p["site"],
                "index": p["structureIndex"],
                "x": [p["ageYears"], POSITIONS[p["position"]], lat, lon],
            }
        )
    return rows


def build_report(
    collection: dict[str, Any], level: float = 0.9, trees: int = 250, seed: int = 0
) -> dict[str, Any]:
    rows = _modelled(collection)
    sites = np.array([r["site"] for r in rows])
    features = np.array([r["x"] for r in rows], dtype=float)
    target = np.log1p(np.array([r["index"] for r in rows], dtype=float))

    result = calibrated_bounds(
        sites, target, forest_fit_predict(features, target, seed=seed, trees=trees), level
    )

    plots = []
    for row, prediction in zip(rows, result.predictions, strict=True):
        quantile = result.quantiles[row["site"]]
        point = float(np.expm1(prediction))
        lower = lower_bound_from_log1p(float(prediction), quantile)
        plots.append(
            {
                "id": row["id"],
                "site": row["site"],
                "point": round(point, 1),
                "lower": round(lower, 1),
                "haircut": round(haircut(point, lower), 4),
            }
        )

    return {
        "level": level,
        "target": TARGET,
        "model": MODEL,
        "overall": {
            "plots": len(rows),
            "sites": len(set(sites.tolist())),
            "coverage": round(result.coverage, 4),
            "medianHaircut": round(result.median_haircut, 4),
        },
        "sites": [
            {
                "site": r.group,
                "plots": r.count,
                "coverage": round(r.coverage, 4),
                "medianHaircut": round(r.median_haircut, 4),
                # Null when too few calibration residuals exist for a finite bound.
                "quantile": None
                if math.isinf(result.quantiles[r.group])
                else round(result.quantiles[r.group], 4),
            }
            for r in result.reports
        ],
        "plots": sorted(plots, key=lambda p: (p["site"], p["id"])),
    }


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("Usage: python -m carbon_iq_model.report <plots.json> <estimates.json>")
        return 1
    collection = json.loads(Path(argv[0]).read_text(encoding="utf-8"))
    report = build_report(collection)
    text = json.dumps(report, separators=(",", ":")) + "\n"
    Path(argv[1]).write_text(text, encoding="utf-8", newline="\n")
    overall = report["overall"]
    print(
        f"{overall['plots']} plots, {overall['sites']} sites, "
        f"coverage {overall['coverage']:.1%}, median haircut {overall['medianHaircut']:.1%}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
