"""Reproduce retrospective UCI 891 classification baselines."""
import argparse
import hashlib
import json
from pathlib import Path

import pandas as pd
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score,brier_score_loss,roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

FIELDS = ["Age","BMI","Smoker","PhysActivity","Fruits","Veggies","HvyAlcoholConsump","Sex"]
TARGETS = {"bp":"HighBP","diabetes":"Diabetes_binary","stroke":"Stroke"}
URL = "https://archive.ics.uci.edu/static/public/891/data.csv"

def train(path):
    frame=pd.read_csv(path)
    x=frame[FIELDS]
    assert len(frame)>200_000 and frame.ID.is_unique and not frame[FIELDS+list(TARGETS.values())].isna().any().any()
    groups=pd.util.hash_pandas_object(x,index=False)
    train_idx, test_idx = next(GroupShuffleSplit(test_size=.2,random_state=42).split(x,groups=groups))
    assert not set(groups.iloc[train_idx]) & set(groups.iloc[test_idx])
    result=dict(url=URL,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),train=len(train_idx),
                test=len(test_idx),seed=42,fields=FIELDS,targets={})
    for topic,label in TARGETS.items():
        y=frame[label].astype(int)
        assert set(y)=={0,1}
        y_test=y.iloc[test_idx]
        fit=dict(events=int(y_test.sum()),metrics={})
        for name,model in [
            ("prevalence",DummyClassifier(strategy="prior")),
            ("logistic",make_pipeline(StandardScaler(),LogisticRegression())),
            ("gradient boosting",HistGradientBoostingClassifier(max_iter=100,max_leaf_nodes=15,random_state=42))]:
            model.fit(x.iloc[train_idx],y.iloc[train_idx])
            p=model.predict_proba(x.iloc[test_idx])[:,1]
            fit["metrics"][name]=[round(float(fn(y_test,p)),4) for fn in [roc_auc_score,average_precision_score,brier_score_loss]]
            if name=="logistic":
                scaler,regression=model.steps[0][1],model.steps[1][1]
                fit["logistic"]=dict(mean=scaler.mean_.tolist(),sd=scaler.scale_.tolist(),
                                     coef=regression.coef_[0].tolist(),intercept=regression.intercept_[0])
        result["targets"][topic]=fit
    return result

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset",type=Path)
    args=parser.parse_args()
    metrics=train(args.dataset)
    Path("web/survey.json").write_text(json.dumps(metrics,indent=2)+"\n")
    print({topic: data["metrics"] for topic,data in metrics["targets"].items()})
