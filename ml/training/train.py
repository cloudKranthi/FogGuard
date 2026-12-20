import csv
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path

os.environ["OMP_NUM_THREADS"] = "1"
import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import (accuracy_score, average_precision_score, brier_score_loss,
                             confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score)
from sklearn.pipeline import make_pipeline

from app.features import FEATURES
from training.prepare_data import SOURCE


def evaluate(model, x, y):
    p = model.predict_proba(x)[:, list(model.classes_).index(1)]
    pred = p >= 0.5
    return dict(accuracy=accuracy_score(y, pred), precision=precision_score(y, pred, zero_division=0),
                recall=recall_score(y, pred, zero_division=0), f1=f1_score(y, pred, zero_division=0),
                roc_auc=roc_auc_score(y, p) if len(set(y)) == 2 else None,
                average_precision=average_precision_score(y, p), brier=brier_score_loss(y, p),
                confusion_matrix=confusion_matrix(y, pred, labels=[0, 1]).tolist())


def main():
    with open("data/severe.csv") as stream:
        rows = list(csv.DictReader(stream))
    years = np.array([int(r["localTime"][:4]) for r in rows])
    x = np.array([[float(r[k]) for k in FEATURES] for r in rows])
    y = np.array([int(r["target"]) for r in rows])
    train, valid, test = years == 2022, years == 2023, years == 2024
    candidates = [
        HistGradientBoostingClassifier(max_leaf_nodes=15, early_stopping=False, random_state=42),
        RandomForestClassifier(n_estimators=60, max_depth=12, min_samples_leaf=15, random_state=42)
    ]
    models = {type(c).__name__: make_pipeline(c) for c in candidates}
    validation = {name: evaluate(m.fit(x[train], y[train]), x[valid], y[valid])
                  for name, m in models.items()}
    best = max(validation, key=lambda name: validation[name]["average_precision"])
    fit = train | valid
    model = models[best].fit(x[fit], y[fit])
    baseline = make_pipeline(StandardScaler(), LogisticRegression(random_state=42)).fit(x[fit], y[fit])
    path = Path("models/fogguard_model.joblib")
    path.parent.mkdir(exist_ok=True)
    joblib.dump(model, path, compress=3)
    metadata = dict(modelVersion="fogguard-200m-v1", modelType=best, features=FEATURES,
                    trainedAt=datetime.now(timezone.utc).isoformat(), source=SOURCE,
                    target="observed visibility < 200 m", size=len(y),
                    sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                    validation2023=validation,
                    splits={key: dict(size=int(mask.sum()), counts=np.bincount(y[mask]).tolist())
                            for key, mask in zip(["2022", "2023", "train", "test2024"], [train, valid, fit, test])},
                    test=evaluate(model, x[test], y[test]),
                    baseline=evaluate(baseline, x[test], y[test]))
    result = json.dumps(metadata, indent=2, allow_nan=False)
    Path("models/metadata.json").write_text(result)
    print(result)


if __name__ == "__main__":
    main()

