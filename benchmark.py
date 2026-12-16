"""Evaluate MedGemma 2 on real validation questions with exact-match scoring."""
import argparse
import json
import math
import re
import time

from datasets import load_dataset
from med import MODEL, generate, load

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("n",type=int,nargs="?",default=100,help="0 runs the complete split")
parser.add_argument("--dataset",choices=["medmcqa","medqa"],default="medmcqa")
parser.add_argument("--validate-data",action="store_true",help="Verify split and schema without loading MedGemma")
args = parser.parse_args()
if args.dataset=="medmcqa":
    source,split="openlifescienceai/medmcqa","validation"
    ds=load_dataset(source,split=split)
    records=[(row["id"],row["question"],[row["op"+k] for k in "abcd"],row["cop"]) for row in ds]
else:
    source,split="GBaker/MedQA-USMLE-4-options","test"
    ds=load_dataset(source,split=split)
    records=[(str(i),row["question"],[row["options"][k] for k in "ABCD"],"ABCD".index(row["answer_idx"]))
             for i,row in enumerate(ds)]
import random
random.Random(42).shuffle(records)
n=args.n or len(records)
if not 0<n<=len(records):
    parser.error("n outside available split")
if args.validate_data:
    assert all(gold in range(4) and len(choices)==4 and all(choices) for _,_,choices,gold in records)
    print(json.dumps(dict(dataset=source,split=split,rows=len(records),fingerprint=ds._fingerprint)))
    raise SystemExit(0)
model,_=load()
correct=invalid=0
results=[]
start=time.monotonic()
for id,question,choices,gold in records[:n]:
    assert gold in range(4)
    options="\n".join(k+". "+v for k,v in zip("ABCD",choices))
    mark=time.monotonic()
    answer=generate("Select the single best answer to the medical exam question. Output only A, B, C or D.\n"
                    +question+"\n"+options,8)
    prediction="ABCD".index(answer) if re.fullmatch("[ABCD]",answer) else -1
    invalid+=prediction<0
    correct+=prediction==gold
    results.append(dict(id=id,prediction=prediction,gold=gold,seconds=round(time.monotonic()-mark,3)))
p=correct/n
z=1.96
denominator=1+z*z/n
center=(p+z*z/(2*n))/denominator
radius=z*math.sqrt((p*(1-p)+z*z/(4*n))/n)/denominator
print(json.dumps(dict(model=MODEL,model_commit=model.config._commit_hash,dataset=source,split=split,
    fingerprint=ds._fingerprint,seed=42,n=n,accuracy=p,wilson_95=[center-radius,center+radius],
    invalid=invalid,total_seconds=round(time.monotonic()-start,3),results=results)))
