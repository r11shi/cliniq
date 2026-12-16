"""Train a small topic suggestion model from MedQuAD question metadata."""
import json
import random
import re
from pathlib import Path

from datasets import load_dataset
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score,f1_score
from sklearn.model_selection import StratifiedGroupKFold

FOCUS = {
    "bp": re.compile(r"(high blood pressure|blood pressure measurement|blood pressure monitors for home|controlling your high blood pressure|hypertension)"),
    "diabetes": re.compile(r"(diabetes|diabetes( mellitus)? type [12]|a1c( test)?|diabetes - tests and checkups)"),
    "stroke": re.compile(r"(stroke|ischemic stroke|hemorrhagic stroke|stroke rehabilitation|recovering after stroke|stroke - discharge)"),
    "heart": re.compile(r"(heart failure|heart failure - (overview|tests|home monitoring)|congestive heart failure)"),
}
HARD_OTHER = re.compile(r"(blood pressure|diabetes|stroke|heart failure|hypertension)",re.I)
TOKEN_PATTERN=r"(?u)\b\w\w+\b"

def training_rows(dataset):
    groups={}
    for item in dataset:
        focus=(item["question_focus"] or "").casefold().strip()
        label=next((key for key,expression in FOCUS.items() if expression.fullmatch(focus)),"other")
        question=re.sub(r"\s+"," ",item["question"]).strip()
        document=item["document_url"] or item["document_id"]
        if not (question and document and focus):
            continue
        # Deduplicate by question before splitting by document.
        groups.setdefault(question.casefold(),(question,label,document))
    positive=[row for row in groups.values() if row[1]!="other"]
    hard=[row for row in groups.values() if row[1]=="other" and HARD_OTHER.search(row[0])]
    random_pool=[row for row in groups.values() if row[1]=="other" and not HARD_OTHER.search(row[0])]
    return positive + hard + random.Random(42).sample(random_pool,500)

def main():
    dataset=load_dataset("lavita/MedQuAD",split="train")
    rows=training_rows(dataset)
    text,labels,groups=zip(*rows)
    train,test=next(StratifiedGroupKFold(5,shuffle=True,random_state=42).split(text,labels,groups))
    assert not {groups[i] for i in train} & {groups[i] for i in test}
    vec=TfidfVectorizer(token_pattern=TOKEN_PATTERN,ngram_range=(1,2),max_features=650,min_df=2)
    fit=vec.fit_transform([text[i] for i in train])
    classifier=LogisticRegression(C=8,class_weight="balanced",max_iter=1500)
    classifier.fit(fit,[labels[i] for i in train])
    matrix=vec.transform([text[i] for i in test])
    predictions=classifier.predict(matrix)
    probabilities=classifier.predict_proba(matrix)
    y=[labels[i] for i in test]
    threshold=.70
    offered=[i for i,p in enumerate(predictions) if p!="other" and probabilities[i].max()>=threshold]
    data=dict(source="lavita/MedQuAD",fingerprint=dataset._fingerprint,train=len(train),test=len(test),
              accuracy=round(accuracy_score(y,predictions),4),macro_f1=round(f1_score(y,predictions,average="macro"),4),
              suggestions=len(offered),correct_suggestions=sum(predictions[i]==y[i] for i in offered),
              threshold=threshold,classes=classifier.classes_.tolist(),
              terms=vec.get_feature_names_out().tolist(),
              idf=[round(x,5) for x in vec.idf_],
              coefficients=[[round(x,5) for x in row] for row in classifier.coef_],
              intercept=[round(x,5) for x in classifier.intercept_])
    Path("topic_model.json").write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n")
    print({key:data[key] for key in ["fingerprint","train","test","accuracy","macro_f1","suggestions","correct_suggestions"]})

if __name__=="__main__":
    main()
