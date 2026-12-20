import hashlib
import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from time import perf_counter

os.environ.setdefault("OMP_NUM_THREADS", "1")
import joblib
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .features import FEATURES
from .schemas import HealthResponse, PredictionRequest, PredictionResponse, SegmentPrediction

log = logging.getLogger("fogguard")


def load():
    path = Path(os.getenv("MODEL_PATH", "models/fogguard_model.joblib"))
    meta = json.loads(Path(os.getenv("MODEL_METADATA_PATH", "models/metadata.json")).read_text())
    if meta["target"] != "observed visibility < 200 m":
        raise ValueError("Wrong visibility threshold")
    if meta["features"] != FEATURES or hashlib.sha256(path.read_bytes()).hexdigest() != meta["sha256"]:
        raise ValueError("Model mismatch")
    model = joblib.load(path)
    version = meta["modelVersion"]
    if not isinstance(version, str) or not version.strip() or set(model.classes_) != {0, 1}:
        raise ValueError("Invalid model")
    idx = list(model.classes_).index(1)
    if not 0 <= model.predict_proba([[15, 12, 80, 5, 6, 1]])[0, idx] <= 1:
        raise ValueError("Invalid output")
    return model, idx, version


@asynccontextmanager
async def lifespan(app):
    log.setLevel(os.getenv("LOG_LEVEL", "INFO").upper())
    if not log.handlers:
        log.addHandler(logging.StreamHandler())
    log.info("Starting FogGuard")
    try:
        model, idx, version = load()
    except Exception as exc:
        log.error("Model load failed (%s)", type(exc).__name__)

        model, idx, version = None, None, "stub-v1"
        log.warning("Using STUB fallback")
    app.state.allow_stub = os.getenv("ALLOW_STUB", "false").lower() == "true"
    app.state.model, app.state.idx = model, idx
    app.state.health = HealthResponse(status="UP", version="1.0.0", modelReady=model is not None,
                                      modelVersion=version, mode="MODEL" if model is not None else "STUB")
    log.info("Loaded mode=%s version=%s", app.state.health.mode, version)
    yield


app = FastAPI(lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def invalid(request: Request, exc: RequestValidationError):
    log.warning("Validation failed")
    return JSONResponse(status_code=422, content={"detail": [{"loc": e["loc"], "type": e["type"], "msg": e["msg"]}
                                                       for e in exc.errors()]})


@app.get("/health")
def health() -> HealthResponse:
    return app.state.health


@app.post("/predict")
def predict(body: PredictionRequest) -> PredictionResponse:
    start = perf_counter()
    samples = body.samples
    state = app.state
    try:
        if state.model is None:
            if not state.allow_stub:
                raise HTTPException(503, "Model unavailable")
            probabilities = [0.5] * len(samples)
        else:
            x = [[getattr(s, key) for key in FEATURES] for s in samples]
            probabilities = state.model.predict_proba(x)[:, state.idx]
        predictions = [SegmentPrediction(sampleId=s.sampleId, lowVisibilityProbability=float(p))
                       for s, p in zip(samples, probabilities, strict=True)]
        return PredictionResponse(modelVersion=state.health.modelVersion, mode=state.health.mode,
                                  predictions=predictions)
    except HTTPException:
        raise
    except Exception as exc:
        log.error("Inference failed (%s)", type(exc).__name__)
        raise HTTPException(503, "Inference unavailable") from None
    finally:
        log.info("batch=%d duration_ms=%.2f", len(samples), 1000 * (perf_counter() - start))

