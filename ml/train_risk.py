"""Train ClinIQ's calibrated condition models on NHANES with temporal validation.

Train: 2013-2014, 2015-2016 and 2017-March 2020. Test: August 2021-August 2023, the newest
cycle (post-pandemic, never seen). Family-history and chest-pain questions were not asked in 2021-23,
so the test also measures performance with those inputs missing.
Within training, participants are split into a fitting set and a calibration set.

* Gradient boosting with native missing-value support, trained on copies of the
  data where whole input groups are hidden, so predictions stay sensible when a
  patient has no lab report or skips questions.
* Isotonic calibration on the calibration set.
* Class-conditional split-conformal thresholds (alpha=0.1) for "uncertain" output.
* Answer models: for each intake question, a classifier that predicts the answer
  from everything else. The app uses them for expected-information-gain ordering.
* Baseline: logistic regression with median imputation and missing indicators.
"""
import json
import pickle
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.isotonic import IsotonicRegression
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from cliniq.blend import Blend  # noqa: E402
from cliniq.features import BY_KEY, CONDITIONS, FEATURE_KEYS, QUESTION_KEYS  # noqa: E402

SEED = 7
ALPHA = 0.1
COPIES = 3
MASKABLE = ["body", "vitals", "labs", "history", "symptoms"]
SCENARIOS = {
    "full": [],
    "no_labs": ["labs"],
    "questionnaire_only": ["labs", "vitals", "body"],
    "labs_and_demographics": ["vitals", "body", "history", "symptoms"],
}
# Questions whose answers are derived from each other are hidden together when
# predicting one of them, because the app asks the parent question first.
LINKED = {
    "chest_pain": ["chest_pain_exertion", "chest_pain_relieved_rest", "severe_chest_pain"],
    "chest_pain_exertion": ["chest_pain_relieved_rest"],
    "smoker_ever": ["smoker_now"],
}
OUT = ROOT / "cliniq" / "models"
REPORT = ROOT / "evaluation" / "risk-models"


def group_columns(groups):
    return [k for k in FEATURE_KEYS if BY_KEY[k].group in groups]


def augment(X, y, rng):
    """Original rows plus copies with input groups and single features hidden."""
    parts, labels = [X], [y]
    for _ in range(COPIES):
        copy = X.copy()
        for group in MASKABLE:
            hide = rng.random(len(copy)) < 0.4
            copy.loc[hide, group_columns([group])] = np.nan
        single = rng.random(copy.shape) < 0.1
        single[:, [FEATURE_KEYS.index("age"), FEATURE_KEYS.index("male")]] = False
        copy = copy.mask(single)
        parts.append(copy)
        labels.append(y)
    return pd.concat(parts, ignore_index=True), np.concatenate(labels)


def booster():
    return HistGradientBoostingClassifier(learning_rate=0.04, max_iter=600, max_leaf_nodes=15,
                                          min_samples_leaf=60, l2_regularization=2.0, early_stopping=True,
                                          validation_fraction=0.15, n_iter_no_change=30,
                                          random_state=SEED)


def logistic():
    return make_pipeline(SimpleImputer(strategy="median", add_indicator=True), StandardScaler(),
                         LogisticRegression(max_iter=2000, C=0.5))


def ece(y, p, bins=10):
    edges = np.quantile(p, np.linspace(0, 1, bins + 1))
    idx = np.clip(np.searchsorted(edges, p, side="right") - 1, 0, bins - 1)
    total = 0.0
    for b in range(bins):
        m = idx == b
        if m.any():
            total += m.mean() * abs(y[m].mean() - p[m].mean())
    return float(total)


def bootstrap_auc(y, p, rng, reps=300):
    values = []
    n = len(y)
    for _ in range(reps):
        i = rng.integers(0, n, n)
        if y[i].min() != y[i].max():
            values.append(roc_auc_score(y[i], p[i]))
    return [float(np.percentile(values, 2.5)), float(np.percentile(values, 97.5))]


def metrics(y, p, rng):
    return {
        "n": int(len(y)), "positives": int(y.sum()),
        "auroc": float(roc_auc_score(y, p)), "auroc_ci95": bootstrap_auc(y, p, rng),
        "auprc": float(average_precision_score(y, p)), "prevalence": float(y.mean()),
        "brier": float(brier_score_loss(y, p)), "ece": ece(y, p),
    }


def conformal_thresholds(y, p):
    """Class-conditional split conformal: per-class quantile of 1 - p(true class)."""
    out = {}
    for label in (0, 1):
        scores = 1 - (p[y == 1] if label == 1 else 1 - p[y == 0])
        n = len(scores)
        level = min(1.0, np.ceil((n + 1) * (1 - ALPHA)) / n)
        out[label] = float(np.quantile(scores, level, method="higher"))
    return out


def prediction_sets(p, q):
    has1 = (1 - p) <= q[1]
    has0 = p <= q[0]
    return has0, has1


def hide(X, groups):
    X = X.copy()
    if groups:
        X[group_columns(groups)] = np.nan
    return X


TEST_CYCLE = "2021-2023"


def screening(y, flagged):
    """Treat "flagged" as a positive screen: the numbers a clinician asks about."""
    tp = int((flagged & (y == 1)).sum()); fp = int((flagged & (y == 0)).sum())
    fn = int((~flagged & (y == 1)).sum()); tn = int((~flagged & (y == 0)).sum())
    div = lambda a, b: float(a / b) if b else None  # noqa: E731
    return {"sensitivity": div(tp, tp + fn), "specificity": div(tn, tn + fp), "ppv": div(tp, tp + fp),
            "npv": div(tn, tn + fn), "tp": tp, "fp": fp, "fn": fn, "tn": tn}


def main():
    started = time.time()
    rng = np.random.default_rng(SEED)
    table = pd.read_csv(ROOT / "data" / "nhanes_adults.csv", index_col=0)
    train_all = table[table.cycle != TEST_CYCLE]
    test_all = table[table.cycle == TEST_CYCLE]
    ids = train_all.index.to_numpy().copy()
    rng.shuffle(ids)
    calib_ids = set(ids[: int(0.2 * len(ids))])
    is_calib = train_all.index.isin(calib_ids)

    artifact = {"feature_keys": FEATURE_KEYS, "conditions": {}, "answers": {},
                "sklearn": sklearn.__version__, "alpha": ALPHA,
                "train_cycles": sorted(set(train_all.cycle)), "test_cycle": TEST_CYCLE}
    report = {"dataset": "NHANES (CDC), adults 18+", "train_cycles": artifact["train_cycles"],
              "test_cycle": TEST_CYCLE, "train_n": int(len(train_all)), "test_n": int(len(test_all)),
              "features": len(FEATURE_KEYS), "seed": SEED, "conformal_alpha": ALPHA,
              "sklearn": sklearn.__version__, "conditions": {}}

    for condition in CONDITIONS:
        label = f"y_{condition}"
        fit = train_all[~is_calib & train_all[label].notna()]
        cal = train_all[is_calib & train_all[label].notna()]
        test = test_all[test_all[label].notna()]
        Xf, yf = augment(fit[FEATURE_KEYS], fit[label].to_numpy(int), rng)
        Xc, yc = augment(cal[FEATURE_KEYS], cal[label].to_numpy(int), rng)

        gbm = booster().fit(Xf, yf)
        base = logistic().fit(Xf, yf)
        candidates = {"gradient_boosting": Blend([gbm], "gradient_boosting"),
                      "logistic": Blend([base], "logistic"),
                      "average": Blend([gbm, base], "average")}
        # Model selection uses the calibration participants only, never the test cycle.
        selection = {k: float(roc_auc_score(yc, m.predict_proba(Xc)[:, 1])) for k, m in candidates.items()}
        chosen = max(selection, key=selection.get)
        model = candidates[chosen]
        iso = IsotonicRegression(out_of_bounds="clip", y_min=1e-4, y_max=1 - 1e-4)
        iso.fit(model.predict_proba(Xc)[:, 1], yc)
        q = conformal_thresholds(yc, iso.predict(model.predict_proba(Xc)[:, 1]))

        result = {"train_n": int(len(fit) + len(cal)), "selected_model": chosen,
                  "calibration_set_auroc": selection, "test": {}}
        for name, groups in SCENARIOS.items():
            Xt = hide(test[FEATURE_KEYS], groups)
            yt = test[label].to_numpy(int)
            p = iso.predict(model.predict_proba(Xt)[:, 1])
            pb = base.predict_proba(Xt)[:, 1]
            has0, has1 = prediction_sets(p, q)
            covered = np.where(yt == 1, has1, has0)
            entry = {
                "cliniq": metrics(yt, p, rng),
                "cliniq_uncalibrated_auroc": float(roc_auc_score(yt, model.predict_proba(Xt)[:, 1])),
                "candidates_auroc": {k: float(roc_auc_score(yt, m.predict_proba(Xt)[:, 1]))
                                     for k, m in candidates.items()},
                "logistic_baseline": metrics(yt, pb, rng),
                "conformal": {
                    "coverage": float(covered.mean()),
                    "coverage_positive": float(covered[yt == 1].mean()),
                    "coverage_negative": float(covered[yt == 0].mean()),
                    "uncertain_rate": float((has0 & has1).mean()),
                    "flag_rate": float((has1 & ~has0).mean()),
                },
                "flagged_as_screen": screening(yt, has1 & ~has0),
            }
            asian = test.asian.to_numpy() == 1
            if yt[asian].min() != yt[asian].max():
                entry["asian_subgroup"] = metrics(yt[asian], p[asian], rng)
            result["test"][name] = entry
        report["conditions"][condition] = result
        artifact["conditions"][condition] = {"model": model, "calibrator": iso, "conformal": q,
                                             "train_prevalence": float(yf.mean())}
        full = result["test"]["full"]["cliniq"]
        print(f"{condition:14s} [{chosen}] AUROC {full['auroc']:.3f} {full['auroc_ci95']} "
              f"baseline {result['test']['full']['logistic_baseline']['auroc']:.3f} "
              f"q-only {result['test']['questionnaire_only']['cliniq']['auroc']:.3f}", flush=True)

    # Answer models for expected-information-gain question ordering.
    train_rows = train_all[FEATURE_KEYS]
    for key in QUESTION_KEYS:
        hidden = [key] + LINKED.get(key, [])
        rows = train_rows[train_rows[key].notna()]
        X, y = augment(rows.drop(columns=hidden), rows[key].to_numpy(int), rng)
        X[hidden] = np.nan
        X = X[FEATURE_KEYS]
        m = HistGradientBoostingClassifier(max_iter=150, learning_rate=0.08, random_state=SEED).fit(X, y)
        artifact["answers"][key] = m
        Xt = test_all[test_all[key].notna()][FEATURE_KEYS].copy()
        if len(Xt) < 50 or Xt[key].nunique() < 2:
            report.setdefault("answer_models", {})[key] = {"auroc": None, "n": 0, "note": f"not asked in {TEST_CYCLE}"}
            continue
        yt = Xt[key].to_numpy(int)
        Xt[hidden] = np.nan
        report.setdefault("answer_models", {})[key] = {
            "auroc": float(roc_auc_score(yt, m.predict_proba(Xt)[:, 1])), "n": int(len(yt))}

    numeric = [k for k in FEATURE_KEYS if BY_KEY[k].kind == "number"]
    artifact["training_range"] = {k: [float(train_rows[k].quantile(0.01)), float(train_rows[k].quantile(0.99))]
                                  for k in numeric}
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / "risk.pkl", "wb") as handle:
        pickle.dump(artifact, handle, protocol=pickle.HIGHEST_PROTOCOL)
    REPORT.mkdir(parents=True, exist_ok=True)
    report["seconds"] = round(time.time() - started, 1)
    (REPORT / "nhanes-temporal.json").write_text(json.dumps(report, indent=2))
    print("saved", OUT / "risk.pkl", f"{(OUT / 'risk.pkl').stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
