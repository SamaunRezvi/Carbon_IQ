"""One-sided split conformal bounds on the log1p scale.

Residuals are prediction minus truth, so a positive residual means the model over-predicted.
The lower bound is the prediction reduced by a high quantile of those residuals.
"""

from __future__ import annotations

import math
from collections.abc import Sequence

import numpy as np


def conformal_quantile(residuals: Sequence[float], level: float) -> float:
    """Finite-sample quantile of the calibration residuals at the given level.

    With too few residuals no finite quantile can give the stated level, and the result is
    infinity. Callers then credit nothing rather than guess.
    """
    if not 0.0 < level < 1.0:
        raise ValueError("level must be strictly between 0 and 1")
    count = len(residuals)
    if count == 0:
        raise ValueError("at least one residual is required")
    rank = math.ceil((count + 1) * level)
    if rank > count:
        return math.inf
    return float(np.sort(np.asarray(residuals, dtype=float))[rank - 1])


def lower_bound_from_log1p(prediction_log1p: float, quantile: float) -> float:
    """Lower bound in original units, never below zero.

    A quantile below zero is treated as zero: the bound is never raised above the prediction.
    """
    if math.isinf(quantile):
        return 0.0
    return max(0.0, float(np.expm1(prediction_log1p - max(quantile, 0.0))))


def haircut(point: float, lower: float) -> float:
    """Share of the point estimate withheld by crediting the lower bound."""
    if point <= 0.0:
        return 0.0
    return 1.0 - lower / point
