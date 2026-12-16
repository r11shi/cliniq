"""CPU inference for optional English topic suggestions trained on MedQuAD."""
import json
import math
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path

@lru_cache(maxsize=1)
def load_topic_model():
    path=Path(__file__).with_suffix(".json")
    if not path.exists():
        return None
    model=json.loads(path.read_text())
    return model,{term:index for index,term in enumerate(model["terms"])}

def topic_suggestion(question):
    fitted=load_topic_model()
    if fitted is None:
        return None
    model,vocabulary=fitted
    unigrams=re.findall(r"(?u)\b\w\w+\b",question.lower())
    bigrams=[" ".join(pair) for pair in zip(unigrams,unigrams[1:])]
    counts=Counter(vocabulary[token] for token in unigrams+bigrams if token in vocabulary)
    weighted={i:count*model["idf"][i] for i,count in counts.items()}
    norm=math.sqrt(sum(value**2 for value in weighted.values()))
    if norm==0:
        return None
    logits=[intercept+sum(value*coefficients[i]/norm for i,value in weighted.items())
            for intercept,coefficients in zip(model["intercept"],model["coefficients"])]
    best=max(range(len(logits)),key=logits.__getitem__)
    top=1/sum(math.exp(value-logits[best]) for value in logits)
    topic=model["classes"][best]
    return topic if topic!="other" and top>=model["threshold"] else None
