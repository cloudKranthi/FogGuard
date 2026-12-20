import pytest
from fastapi.testclient import TestClient
from app.main import app

S = dict(sampleId="segment-0", tempC=12.5, dewPointC=11.8, humidityPct=96.0,
         windKmh=3.5, hour=6, month=12)


@pytest.fixture
def client(monkeypatch):
    for key in ("MODEL_PATH", "MODEL_METADATA_PATH"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("ALLOW_STUB", "false")
    with TestClient(app) as c:
        yield c


def test_health(client):
    assert client.get("/health").json() == dict(status="UP", version="1.0.0", modelReady=True,
                                                modelVersion="fogguard-200m-v1", mode="MODEL")


@pytest.mark.parametrize("n", [1, 30])
def test_batch(client, n):
    samples = [dict(S, sampleId=f" x-{n-i} ", hour=i % 24) for i in range(n)]
    result = client.post("/predict", json={"samples": samples}).json()
    assert result["mode"] == "MODEL" and result["modelVersion"] == "fogguard-200m-v1"
    for s, p in zip(samples, result["predictions"], strict=True):
        assert p["sampleId"] == s["sampleId"]
        assert 0 <= p["lowVisibilityProbability"] <= 1
        assert p == client.post("/predict", json={"samples": [s]}).json()["predictions"][0]


@pytest.mark.parametrize("samples", [[], [S, S], [{}], [dict(S, sampleId=str(i)) for i in range(31)]]
                         + [[dict(S, **{key: value})] for key, value in [
                             ("humidityPct", -1), ("humidityPct", 101), ("hour", -1), ("hour", 24),
                             ("month", 0), ("month", 13), ("windKmh", -1), ("sampleId", " "),
                             ("month", True), ("hour", 1.5)]])
def test_invalid(client, samples):
    assert client.post("/predict", json={"samples": samples}).status_code == 422


@pytest.mark.parametrize("value", ["NaN", "Infinity", "-Infinity", "1e999"])
def test_nonfinite(client, value):
    import json
    body = json.dumps({"samples": [S]}).replace("12.5", value)
    assert client.post("/predict", content=body, headers={"Content-Type": "application/json"}).status_code == 422


def test_missing(monkeypatch, tmp_path):
    monkeypatch.setenv("MODEL_PATH", str(tmp_path / "absent"))
    monkeypatch.setenv("ALLOW_STUB", "true")
    with TestClient(app) as c:
        assert c.get("/health").json() == dict(status="UP", version="1.0.0", modelReady=False,
                                               modelVersion="stub-v1", mode="STUB")
        assert c.post("/predict", json={"samples": [S]}).json() == dict(
            mode="STUB", modelVersion="stub-v1",
            predictions=[dict(sampleId=S["sampleId"], lowVisibilityProbability=0.5)])
    monkeypatch.setenv("ALLOW_STUB", "false")
    with TestClient(app) as c:
        assert c.get("/health").json()["modelReady"] is False
        assert c.post("/predict", json={"samples": [S]}).status_code == 503


def test_corrupt(tmp_path, monkeypatch):
    bad = tmp_path / "bad"
    bad.write_bytes(b"broken")
    monkeypatch.setenv("MODEL_PATH", str(bad))
    monkeypatch.setenv("ALLOW_STUB", "false")
    with TestClient(app) as c:
        assert c.get("/health").json()["mode"] == "STUB"
        assert c.post("/predict", json={"samples": [S]}).status_code == 503


def test_positive_column(client):
    import numpy as np
    class Reversed:
        classes_ = [1, 0]

        def predict_proba(self, x):
            return np.array([[0.75, 0.25]] * len(x))
    from unittest.mock import patch
    with patch("app.main.joblib.load", return_value=Reversed()), TestClient(app) as c:
        result = c.post("/predict", json={"samples": [S]}).json()
        assert result["predictions"][0]["lowVisibilityProbability"] == 0.75

