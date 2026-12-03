"""HTTP interface of the modelling service."""

from __future__ import annotations

import math
from typing import Annotated

from fastapi import FastAPI
from pydantic import BaseModel, Field

from carbon_iq_model import __version__
from carbon_iq_model.conformal import conformal_quantile, haircut, lower_bound_from_log1p

FiniteFloat = Annotated[float, Field(allow_inf_nan=False)]


class LowerBoundRequest(BaseModel):
    level: float = Field(gt=0.0, lt=1.0, default=0.9)
    residuals: list[FiniteFloat] = Field(
        min_length=1, description="Prediction minus truth, log1p scale."
    )
    predictions_log1p: list[FiniteFloat] = Field(min_length=1)


class LowerBoundResponse(BaseModel):
    level: float
    quantile: float | None = Field(description="Null when calibration data is too small.")
    sufficient_calibration: bool
    lower: list[float]
    haircut: list[float]


app = FastAPI(title="Carbon_IQ model service", version=__version__)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "version": __version__}


@app.post("/v1/lower-bounds")
def lower_bounds(request: LowerBoundRequest) -> LowerBoundResponse:
    """Lower bounds for new predictions from stored calibration residuals."""
    quantile = conformal_quantile(request.residuals, request.level)
    lower = [lower_bound_from_log1p(p, quantile) for p in request.predictions_log1p]
    points = [math.expm1(p) for p in request.predictions_log1p]
    return LowerBoundResponse(
        level=request.level,
        quantile=None if math.isinf(quantile) else quantile,
        sufficient_calibration=not math.isinf(quantile),
        lower=lower,
        haircut=[haircut(pt, lo) for pt, lo in zip(points, lower, strict=True)],
    )
