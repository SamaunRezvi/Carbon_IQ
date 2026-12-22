from test_report import make_collection

from carbon_iq_model.explain import build_explanations


def test_every_modelled_plot_gets_three_effects_above_minus_one():
    drivers = build_explanations(make_collection(), trees=30)["drivers"]
    assert len(drivers) == 60
    for row in drivers:
        assert row["point"] > 0
        assert all(row[k] > -1 for k in ("age", "position", "location"))


def test_stand_age_matters_where_the_index_grows_with_age():
    drivers = build_explanations(make_collection(), trees=30)["drivers"]
    mean_age = sum(abs(r["age"]) for r in drivers) / len(drivers)
    mean_position = sum(abs(r["position"]) for r in drivers) / len(drivers)
    assert mean_age > mean_position
