"""The estimation model used in the validation tests: a small random forest."""

from __future__ import annotations

import numpy as np
from sklearn.ensemble import RandomForestRegressor

from carbon_iq_model.validation import Array, FitPredict, Indices


def forest_fit_predict(
    features: Array, target: Array, seed: int = 0, trees: int = 250
) -> FitPredict:
    """Build a `FitPredict` over fixed features and target."""

    def fit_predict(train: Indices, test: Indices) -> Array:
        model = RandomForestRegressor(
            n_estimators=trees, min_samples_leaf=3, random_state=seed, n_jobs=1
        )
        model.fit(features[train], target[train])
        return np.asarray(model.predict(features[test]), dtype=float)

    return fit_predict
