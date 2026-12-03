import math

import numpy as np
import pytest

from carbon_iq_model.conformal import conformal_quantile, haircut, lower_bound_from_log1p


def test_quantile_is_infinite_when_calibration_is_too_small():
    # At level 0.9 a finite guarantee needs at least nine residuals.
    assert math.isinf(conformal_quantile([0.1] * 8, 0.9))


def test_quantile_uses_the_finite_sample_rank():
    residuals = list(range(1, 10))  # nine values: rank ceil(10 * 0.9) = 9
    assert conformal_quantile(residuals, 0.9) == 9.0
    assert conformal_quantile(list(range(1, 21)), 0.9) == 19.0  # rank ceil(21 * 0.9) = 19


def test_quantile_rejects_bad_input():
    with pytest.raises(ValueError, match="at least one residual"):
        conformal_quantile([], 0.9)
    with pytest.raises(ValueError, match="level"):
        conformal_quantile([0.1], 1.0)


def test_bound_reaches_the_target_level_on_exchangeable_data():
    rng = np.random.default_rng(11)
    hits, trials = 0, 4000
    for _ in range(trials):
        calibration = rng.normal(size=50)
        new = rng.normal()
        if new <= conformal_quantile(calibration.tolist(), 0.9):
            hits += 1
    assert hits / trials >= 0.88


def test_lower_bound_never_exceeds_the_prediction_or_goes_below_zero():
    prediction = math.log1p(100.0)
    assert lower_bound_from_log1p(prediction, 0.5) < 100.0
    assert lower_bound_from_log1p(prediction, -0.5) == pytest.approx(100.0)  # never raised
    assert lower_bound_from_log1p(prediction, 99.0) == 0.0
    assert lower_bound_from_log1p(prediction, math.inf) == 0.0


def test_haircut_is_the_withheld_share():
    assert haircut(100.0, 60.0) == pytest.approx(0.4)
    assert haircut(100.0, 100.0) == 0.0
    assert haircut(0.0, 0.0) == 0.0
