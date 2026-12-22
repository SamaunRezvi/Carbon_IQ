"""What drove each plot estimate: stand age, tidal position or place.

For a plot, the model that never saw its site is asked again with one driver swapped for the
value of every plot of the other sites in turn. The share by which the real estimate sits above
or below the average of those answers is that driver's effect. It describes this model, not
the forest, and the two coordinates are swapped together as one driver called location.

Run with `python -m carbon_iq_model.explain <plots.json> <explanations.json>`.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.ensemble import RandomForestRegressor

from carbon_iq_model.report import _modelled

# Feature columns of each driver: age, position, latitude, longitude.
DRIVERS = {"age": [0], "position": [1], "location": [2, 3]}


def build_explanations(
    collection: dict[str, Any], trees: int = 250, seed: int = 0
) -> dict[str, Any]:
    rows = _modelled(collection)
    sites = np.array([r["site"] for r in rows])
    features = np.array([r["x"] for r in rows], dtype=float)
    target = np.log1p(np.array([r["index"] for r in rows], dtype=float))

    out: list[dict[str, Any]] = []
    for site in sorted(set(sites.tolist())):
        test = np.where(sites == site)[0]
        train = np.where(sites != site)[0]
        model = RandomForestRegressor(
            n_estimators=trees, min_samples_leaf=3, random_state=seed, n_jobs=1
        )
        model.fit(features[train], target[train])
        point = np.expm1(model.predict(features[test]))
        effects: dict[str, np.ndarray] = {}
        for name, columns in DRIVERS.items():
            total = np.zeros(len(test))
            for other in train:
                swapped = features[test].copy()
                swapped[:, columns] = features[other, columns]
                total += np.expm1(model.predict(swapped))
            effects[name] = point / (total / len(train)) - 1
        for i, index in enumerate(test):
            out.append(
                {
                    "id": rows[index]["id"],
                    "point": round(float(point[i]), 1),
                    **{k: round(float(v[i]), 3) for k, v in effects.items()},
                }
            )
    out.sort(key=lambda r: r["id"])
    return {"drivers": out}


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("Usage: python -m carbon_iq_model.explain <plots.json> <explanations.json>")
        return 1
    collection = json.loads(Path(argv[0]).read_text(encoding="utf-8"))
    report = build_explanations(collection)
    Path(argv[1]).write_text(
        json.dumps(report, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n"
    )
    print(f"{len(report['drivers'])} plots explained")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
