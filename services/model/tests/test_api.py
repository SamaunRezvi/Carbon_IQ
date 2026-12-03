import math

from fastapi.testclient import TestClient

from carbon_iq_model.api import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_lower_bounds_for_new_predictions():
    residuals = [0.05 * i for i in range(20)]
    body = {"level": 0.9, "residuals": residuals, "predictions_log1p": [math.log1p(100.0)]}
    response = client.post("/v1/lower-bounds", json=body)
    assert response.status_code == 200
    data = response.json()
    assert data["sufficient_calibration"] is True
    assert 0.0 < data["lower"][0] < 100.0
    assert 0.0 < data["haircut"][0] < 1.0


def test_too_little_calibration_returns_zero_credit():
    body = {"level": 0.9, "residuals": [0.1, 0.2], "predictions_log1p": [4.0]}
    data = client.post("/v1/lower-bounds", json=body).json()
    assert data["sufficient_calibration"] is False
    assert data["quantile"] is None
    assert data["lower"] == [0.0]
    assert data["haircut"] == [1.0]


def test_invalid_requests_are_rejected():
    bad_level = {"level": 1.5, "residuals": [0.1], "predictions_log1p": [1.0]}
    assert client.post("/v1/lower-bounds", json=bad_level).status_code == 422
    empty = {"level": 0.9, "residuals": [], "predictions_log1p": [1.0]}
    assert client.post("/v1/lower-bounds", json=empty).status_code == 422
