"""Reproduce the public research panel from the UCI cohort."""
import hashlib, json
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.dummy import DummyClassifier
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss

source = Path("cohort.csv")
assert hashlib.sha256(source.read_bytes()).hexdigest() == "9c73cea7468ff5d517801ec050fe9993da5912fce4b56f296f8df3b38dd75912"
d = pd.read_csv(source)
assert len(d)==299 and not d.isna().any().any() and not d.duplicated().any()
# Alive but lost to follow-up before day 90 is unknown.
known = d[(d.time >= 90) | (d.DEATH_EVENT == 1)]
y = ((known.time <= 90) & (known.DEATH_EVENT == 1)).astype(int)
fields = ['age','ejection_fraction','serum_creatinine','serum_sodium']
cv = StratifiedKFold(5, shuffle=True, random_state=42)
out = dict(n=len(y), events=int(y.sum()), excluded=len(d)-len(y), metrics={})
for name, cols in [('baseline',fields),('pair',fields[1:3]),('full',fields)]:
    X = known[cols]
    model = DummyClassifier(strategy='prior') if name=='baseline' else make_pipeline(StandardScaler(), LogisticRegression())
    p = cross_val_predict(model,X,y,cv=cv,method='predict_proba')[:,1]
    out['metrics'][name] = [round(float(metric(y,p)),4) for metric in (roc_auc_score, average_precision_score,brier_score_loss)]
    if name=='full':
        scaler,lr = model.fit(X,y)
        out.update(fields=fields, mean=scaler.mean_.tolist(), sd=scaler.scale_.tolist(),
                   coef=lr.coef_[0].tolist(), intercept=float(lr.intercept_[0]),
                   bounds=X.agg(['min','max']).values.T.tolist())
        out['check']=[X.iloc[0].tolist(),float(model.predict_proba(X)[0,1])]
from sklearn.naive_bayes import GaussianNB
nb = GaussianNB()
p = cross_val_predict(nb,X,y,cv=cv,method="predict_proba")[:,1]
out["metrics"]["Bayes"] = [round(float(metric(y,p)),4) for metric in (roc_auc_score,average_precision_score,brier_score_loss)]
nb.fit(X,y)
out["bayes"]=dict(mu=nb.theta_.tolist(),var=nb.var_.tolist(),prior=nb.class_prior_[1],check=nb.predict_proba(X)[0,1])
print(out)
Path('web/model.js').write_text('const study = '+json.dumps(out,indent=2)+';\n')
