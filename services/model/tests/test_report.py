import numpy as np

from carbon_iq_model.report import build_report

# Invented plots used only to test the report. They are not survey data.


def make_collection(sites: int = 5, per_site: int = 12):
    rng = np.random.default_rng(1)
    features = []
    for s in range(sites):
        for i in range(per_site):
            age = float(rng.integers(5, 40))
            index = float(np.expm1(np.log1p(2000 + 900 * age) + rng.normal(0, 0.2)))
            features.append(
                {
                    "geometry": {"coordinates": [90 + s * 0.1, 22 + i * 0.001]},
                    "properties": {
                        "id": f"S{s}P{i}",
                        "stand": "plantation",
                        "site": f"site-{s}",
                        "position": ["Landward", "Middle", "Seaside"][i % 3],
                        "ageYears": age,
                        "structureIndex": index,
                    },
                }
            )
    return {"features": features}


def test_every_modelled_plot_has_a_bound_below_its_estimate():
    report = build_report(make_collection(), trees=30)
    assert len(report["plots"]) == 60
    assert all(0 <= p["lower"] <= p["point"] for p in report["plots"])
    assert all(0.0 <= p["haircut"] <= 1.0 for p in report["plots"])


def test_site_rows_add_up_to_the_overall_counts():
    report = build_report(make_collection(), trees=30)
    assert report["overall"]["plots"] == sum(s["plots"] for s in report["sites"])
    assert report["overall"]["sites"] == len(report["sites"])


def test_reference_and_incomplete_plots_are_left_out():
    collection = make_collection()
    extra = [
        {
            "geometry": {"coordinates": [90, 22]},
            "properties": {
                "id": "REF1",
                "stand": "reference",
                "site": "ref",
                "position": "Middle",
                "ageYears": None,
                "structureIndex": 5.0,
            },
        },
        {
            "geometry": {"coordinates": [90, 22]},
            "properties": {
                "id": "NOAGE",
                "stand": "plantation",
                "site": "site-0",
                "position": "Middle",
                "ageYears": None,
                "structureIndex": 5.0,
            },
        },
    ]
    collection["features"].extend(extra)
    ids = {p["id"] for p in build_report(collection, trees=30)["plots"]}
    assert "REF1" not in ids
    assert "NOAGE" not in ids


def test_the_same_input_gives_the_same_report():
    assert build_report(make_collection(), trees=30) == build_report(make_collection(), trees=30)
