import numpy as np

from carbon_iq_model.estimator import forest_fit_predict
from carbon_iq_model.validation import calibrated_bounds, leave_one_group_out

# Synthetic data used only to test the procedure. It is not a result about carbon.


def make_data(seed: int = 3, groups: int = 6, per_group: int = 30):
    rng = np.random.default_rng(seed)
    names = np.repeat([f"site-{i}" for i in range(groups)], per_group)
    x = rng.uniform(0, 10, size=(groups * per_group, 1))
    y = np.log1p(5 + 3 * x[:, 0]) + rng.normal(0, 0.2, size=groups * per_group)
    return names, x, y


def test_no_prediction_comes_from_a_model_that_saw_its_group():
    names, _x, _y = make_data()
    seen: list[tuple[set[str], set[str]]] = []

    def spy(train, test):
        seen.append((set(names[train].tolist()), set(names[test].tolist())))
        return np.zeros(len(test))

    leave_one_group_out(names, np.arange(len(names)), spy)
    assert seen
    for train_groups, test_groups in seen:
        assert train_groups.isdisjoint(test_groups)


def test_a_sites_bound_does_not_depend_on_its_own_measurements():
    names, x, y = make_data(seed=7, groups=5, per_group=25)
    before = calibrated_bounds(names, y, forest_fit_predict(x, y, trees=30), level=0.9)

    changed = y.copy()
    changed[names == "site-2"] += 5.0  # corrupt one site's own measurements
    after = calibrated_bounds(names, changed, forest_fit_predict(x, changed, trees=30), level=0.9)

    # Site-2's quantile and predictions come from the other sites only, so they must not move.
    assert after.quantiles["site-2"] == before.quantiles["site-2"]
    site_2 = names == "site-2"
    assert np.array_equal(after.predictions[site_2], before.predictions[site_2])
    # The other sites calibrate on site-2's residuals, so their quantiles do change.
    assert after.quantiles["site-0"] != before.quantiles["site-0"]


def test_bounds_cover_at_about_the_target_level_and_stay_below_predictions():
    names, x, y = make_data(seed=5, groups=8, per_group=40)
    result = calibrated_bounds(names, y, forest_fit_predict(x, y, trees=40), level=0.9)
    assert result.coverage >= 0.85
    assert np.all(result.lower_log1p <= result.predictions)
    assert 0.0 <= result.median_haircut < 1.0
    assert sum(r.count for r in result.reports) == len(names)


def test_too_few_groups_give_no_credit_instead_of_a_guess():
    names, x, y = make_data(groups=2, per_group=3)
    result = calibrated_bounds(names, y, forest_fit_predict(x, y, trees=40), level=0.9)
    assert all(np.isinf(q) for q in result.quantiles.values())
    assert np.all(np.isneginf(result.lower_log1p))
    assert result.median_haircut == 1.0
