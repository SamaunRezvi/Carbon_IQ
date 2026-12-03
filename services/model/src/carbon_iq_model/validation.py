"""Leave-one-group-out validation with a bound calibrated only on the other groups.

A group is a site. Every prediction and every bound for a site comes from a model that never
saw that site, and the calibration residuals come from the other sites only.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray

from carbon_iq_model.conformal import conformal_quantile, haircut

Array = NDArray[np.float64]
Indices = NDArray[np.intp]
FitPredict = Callable[[Indices, Indices], Array]
"""Fit on the training indices and return predictions for the test indices."""


@dataclass(frozen=True)
class GroupReport:
    group: str
    count: int
    coverage: float
    median_haircut: float


@dataclass(frozen=True)
class BoundResult:
    predictions: Array
    lower_log1p: Array
    quantiles: dict[str, float]
    reports: list[GroupReport]
    coverage: float
    median_haircut: float


def leave_one_group_out(
    groups: NDArray[np.str_], indices: Indices, fit_predict: FitPredict
) -> Array:
    """Predictions for `indices`, each from a model fitted without that sample's group."""
    predictions = np.full(len(groups), np.nan)
    for group in sorted(set(groups[indices].tolist())):
        test = indices[groups[indices] == group]
        train = indices[groups[indices] != group]
        if len(train) > 0:
            predictions[test] = fit_predict(train, test)
    return predictions


def calibrated_bounds(
    groups: NDArray[np.str_],
    target_log1p: Array,
    fit_predict: FitPredict,
    level: float = 0.9,
) -> BoundResult:
    """Prediction and one-sided lower bound for every sample, group by group."""
    if len(set(groups.tolist())) < 2:
        raise ValueError("at least two groups are required to calibrate on other groups")
    everyone = np.arange(len(groups), dtype=np.intp)
    predictions = np.full(len(groups), np.nan)
    lower = np.full(len(groups), np.nan)
    quantiles: dict[str, float] = {}
    reports: list[GroupReport] = []
    hairs: list[float] = []
    covered: list[bool] = []

    for group in sorted(set(groups.tolist())):
        test = everyone[groups == group]
        train = everyone[groups != group]
        inner = leave_one_group_out(groups, train, fit_predict)
        residuals = inner[train] - target_log1p[train]
        residuals = residuals[np.isfinite(residuals)]
        # With one calibration group left there is nothing to hold out, so no finite bound.
        quantile = conformal_quantile(residuals.tolist(), level) if residuals.size else np.inf
        quantiles[group] = float(quantile)
        predictions[test] = fit_predict(train, test)
        shift = np.inf if np.isinf(quantile) else max(quantile, 0.0)
        lower[test] = predictions[test] - shift

        ok = target_log1p[test] >= lower[test]
        group_hair = [
            haircut(float(np.expm1(p)), float(max(0.0, np.expm1(lo))))
            for p, lo in zip(predictions[test], lower[test], strict=True)
        ]
        covered.extend(ok.tolist())
        hairs.extend(group_hair)
        reports.append(
            GroupReport(group, len(test), float(ok.mean()), float(np.median(group_hair)))
        )

    return BoundResult(
        predictions=predictions,
        lower_log1p=lower,
        quantiles=quantiles,
        reports=reports,
        coverage=float(np.mean(covered)),
        median_haircut=float(np.median(hairs)),
    )
