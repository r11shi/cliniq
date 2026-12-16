"""Calibrated condition estimates, explanations and next-question selection."""
import math
import pickle
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

from .features import BY_KEY, CONDITION_LABELS, CONDITIONS, FEATURE_KEYS, QUESTION_KEYS

ARTIFACT = Path(__file__).parent / "models" / "risk.pkl"

# The app asks a follow-up question only once its parent has been answered "yes".
REQUIRES = {
    "chest_pain_exertion": ("chest_pain", 1),
    "chest_pain_relieved_rest": ("chest_pain_exertion", 1),
    "severe_chest_pain": ("chest_pain", 1),
    "smoker_now": ("smoker_ever", 1),
}
# Answering "no" to a parent determines these children.
IMPLIED_NO = {
    "chest_pain": ["chest_pain_exertion", "severe_chest_pain"],
    "smoker_ever": ["smoker_now"],
}


@lru_cache(maxsize=1)
def artifact():
    with open(ARTIFACT, "rb") as handle:
        return pickle.load(handle)


def frame(values, rows=1):
    data = {k: [values.get(k, np.nan)] * rows for k in FEATURE_KEYS}
    return pd.DataFrame(data, dtype=float)


def predict_many(X):
    """Calibrated probability per condition for each row of X."""
    out = {}
    for condition, entry in artifact()["conditions"].items():
        raw = entry["model"].predict_proba(X)[:, 1]
        out[condition] = entry["calibrator"].predict(raw)
    return out


def entropy(p):
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return -(p * np.log2(p) + (1 - p) * np.log2(1 - p))


def status(p, q):
    has1 = (1 - p) <= q[1]
    has0 = p <= q[0]
    if has1 and not has0:
        return "flagged"
    if has0 and not has1:
        return "not_flagged"
    return "uncertain"


def explain(values, condition):
    """Occlusion attribution: how much each known input moves the model score.

    The models were trained with inputs randomly hidden, so removing a known value
    is a meaningful counterfactual ("as if this were not known"). Effects use the
    smooth uncalibrated score, because the step-shaped isotonic map would give
    many inputs identical effects.
    """
    known = [k for k in FEATURE_KEYS if k in values and k not in ("age", "male")]
    if not known:
        return []
    model = artifact()["conditions"][condition]["model"]
    base_p = float(model.predict_proba(frame(values))[:, 1][0])
    X = frame(values, len(known))
    for i, k in enumerate(known):
        X.loc[i, k] = np.nan
    without = model.predict_proba(X)[:, 1]
    effects = [{"feature": k, "label": BY_KEY[k].label, "value": values[k],
                "effect": float(base_p - w)} for k, w in zip(known, without)]
    effects.sort(key=lambda e: -abs(e["effect"]))
    return [e for e in effects[:4] if abs(e["effect"]) >= 0.005]


def out_of_range(values):
    ranges = artifact()["training_range"]
    flags = []
    for k, (low, high) in ranges.items():
        v = values.get(k)
        if v is not None and not (low <= v <= high):
            flags.append({"feature": k, "label": BY_KEY[k].label, "value": v, "range": [low, high]})
    return flags


def assess(values):
    """Risk table for the current state. values: {feature_key: float}."""
    values = {k: float(v) for k, v in values.items() if k in BY_KEY and v is not None}
    if "age" not in values:
        return {"ready": False, "reason": "age_required", "conditions": []}
    probs = predict_many(frame(values))
    unusual = out_of_range(values)
    rows = []
    for condition in CONDITIONS:
        entry = artifact()["conditions"][condition]
        p = float(probs[condition][0])
        rows.append({
            "condition": condition, "label": CONDITION_LABELS[condition],
            "probability": p, "baseline": entry["train_prevalence"],
            "relative": p / entry["train_prevalence"],
            "status": "uncertain" if unusual else status(p, entry["conformal"]),
            "drivers": explain(values, condition),
        })
    known = sum(1 for k in FEATURE_KEYS if k in values)
    return {"ready": True, "conditions": rows, "inputs_known": known, "inputs_total": len(FEATURE_KEYS),
            "out_of_training_range": unusual,
            "model": {"source": "NHANES 2013-2016 (CDC), adults", "test": "NHANES 2017-2018 temporal holdout",
                      "conformal_alpha": artifact()["alpha"]}}


def eligible(key, values, asked):
    if key in values or key in asked:
        return False
    parent = REQUIRES.get(key)
    return parent is None or values.get(parent[0]) == parent[1]


def next_questions(values, asked=(), limit=3):
    """Rank unanswered questions by expected reduction in total uncertainty.

    Gain(q) = H(now) - [P(yes) H(after yes) + P(no) H(after no)], with H the
    summed binary entropy of the five calibrated estimates and P(yes) taken from
    an answer model trained on NHANES respondents.
    """
    values = {k: float(v) for k, v in values.items() if v is not None}
    if "age" not in values:
        return []
    candidates = [k for k in QUESTION_KEYS if eligible(k, values, set(asked))]
    if not candidates:
        return []
    now = sum(entropy(p[0]) for p in predict_many(frame(values)).values())
    X = frame(values, 2 * len(candidates))
    for i, k in enumerate(candidates):
        X.loc[2 * i, k] = 1.0
        X.loc[2 * i + 1, k] = 0.0
    after = sum(entropy(p) for p in predict_many(X).values())
    base = frame(values)
    ranked = []
    for i, k in enumerate(candidates):
        p_yes = float(artifact()["answers"][k].predict_proba(base)[:, 1][0])
        expected = p_yes * after[2 * i] + (1 - p_yes) * after[2 * i + 1]
        ranked.append({"key": k, "question": BY_KEY[k].question, "p_yes": p_yes,
                       "information_gain": float(now - expected)})
    ranked.sort(key=lambda r: -r["information_gain"])
    return ranked[:limit]


def apply_answer(values, key, answer):
    values = dict(values)
    values[key] = 1.0 if answer else 0.0
    if not answer:
        for child in IMPLIED_NO.get(key, []):
            values.setdefault(child, 0.0)
    return values


def total_entropy(values):
    return float(sum(entropy(p[0]) for p in predict_many(frame(values)).values()))


def bits(x):
    return round(x, 3) if math.isfinite(x) else None
