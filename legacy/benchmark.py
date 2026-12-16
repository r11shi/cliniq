"""Evaluate the same MedGemma prompt on the two official exam-question splits."""
import argparse
import json
import math
import os
import random
import re
import sys
import time

from pathlib import Path

from datasets import load_dataset
from med import MODEL, answer_exam_batch

def load_examples(dataset):
    if dataset=="medmcqa":
        source,split="openlifescienceai/medmcqa","validation"
        ds=load_dataset(source,split=split)
        records=[(row["id"],row["question"],[row["op"+k] for k in "abcd"],row["cop"]) for row in ds]
    else:
        source,split="GBaker/MedQA-USMLE-4-options","test"
        ds=load_dataset(source,split=split)
        records=[(str(i),row["question"],[row["options"][k] for k in "ABCD"],"ABCD".index(row["answer_idx"]))
                 for i,row in enumerate(ds)]
    random.Random(42).shuffle(records)
    return dict(dataset=source,split=split,fingerprint=ds._fingerprint,seed=42),records

def wilson(correct, n):
    z=1.96
    p=correct/n
    denominator=1+z*z/n
    center=(p+z*z/(2*n))/denominator
    radius=z*math.sqrt((p*(1-p)+z*z/(4*n))/n)/denominator
    return [max(0,center-radius),min(1,center+radius)]

def score_choice(answer, parse_leading_choice):
    if not isinstance(answer,str):
        return -1
    if parse_leading_choice:
        # Accept an explicit choice at the start. Ignore letters mentioned later in explanations.
        pattern=(r"^(?:(?i:the (?:correct|best|most likely) (?:answer|option|diagnosis) is)\s+|"
                 r"(?i:(?:final |correct )?(?:answer|option))[ :]+)?"
                 r"[\s*_(]*(?P<option>[ABCD])(?=$|[.*_):,-]|[ \t]*\r?\n)")
        match=re.match(pattern,answer.strip())
        return "ABCD".index(match.group("option").upper()) if match else -1
    return "ABCD".index(answer) if re.fullmatch("[ABCD]",answer) else -1

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("n",type=int,nargs="?",default=100,help="0 runs the complete split")
    parser.add_argument("--dataset",choices=["medmcqa","medqa"],default="medmcqa")
    parser.add_argument("--space",action="store_true",help="Use the Space configured in MED_SPACE and MED_KEY")
    parser.add_argument("--batch-size",type=int,default=4,choices=range(1,9))
    parser.add_argument("--validate-data",action="store_true")
    parser.add_argument("--output-trace",type=Path,
                        help="Optional local JSONL file with model responses for auditing scoring")
    decoding=parser.add_mutually_exclusive_group()
    decoding.add_argument("--parse-leading-choice",action="store_true",
                          help="Use free decoding and score an explicitly stated leading choice")
    decoding.add_argument("--constrained-choice",action="store_true",
                        help="Restrict local llama.cpp exam output to one A–D choice")
    parser.add_argument("--progress",action="store_true",help="Write batch progress to stderr")
    args=parser.parse_args()
    meta,records=load_examples(args.dataset)
    assert all(gold in range(4) and len(choices)==4 and all(choices) for _,_,choices,gold in records)
    if args.validate_data:
        print(json.dumps(meta | {"rows":len(records)}))
        return
    n=args.n or len(records)
    if not 0<n<=len(records):
        parser.error("n outside available split")
    if args.constrained_choice and (args.space or not os.getenv("MED_LLAMA_URL")):
        parser.error("--constrained-choice requires MED_LLAMA_URL and a local run")
    if args.space:
        from inference_client import space_predict
        def infer(items):
            return space_predict({"mode":"benchmark","items":items,
                                  "parse_leading_choice":args.parse_leading_choice},timeout=120)
    else:
        def infer(items):
            return answer_exam_batch(items,choice_letters=args.constrained_choice,
                                     parse_leading_choice=args.parse_leading_choice)
    if args.output_trace:
        args.output_trace.write_text("")
    results=[]
    start=time.monotonic()
    revision=None
    runtime=None
    failure=None
    for offset in range(0,n,args.batch_size):
        batch=records[offset:min(offset+args.batch_size,n)]
        try:
            response=infer([dict(question=question,choices=choices) for _,question,choices,_ in batch])
            if response["model"]!=MODEL or len(response["items"])!=len(batch):
                raise ValueError("Unexpected model output.")
            if results and (response["revision"]!=revision or response.get("runtime")!=runtime):
                raise ValueError("Model revision changed during the run.")
            revision=response["revision"]
            runtime=response.get("runtime")
        except Exception as error:
            failure=type(error).__name__
            break
        for (id,_,_,gold), item in zip(batch,response["items"]):
            answer=item["answer"]
            pred=score_choice(answer,args.parse_leading_choice)
            row=dict(id=id,prediction=pred,gold=gold,seconds=item["seconds"])
            results.append(row)
            if args.output_trace:
                with args.output_trace.open("a") as trace:
                    trace.write(json.dumps(row | {"answer":answer})+"\n")
        if args.progress and (len(results)%20==0 or len(results)==n):
            print(f"{args.dataset}: {len(results)}/{n} scored",file=sys.stderr,flush=True)
    scored=len(results)
    correct=sum(row["prediction"]==row["gold"] for row in results)
    print(json.dumps(meta | dict(model=MODEL,model_commit=revision,runtime=runtime,
          decoding=("choice A–D grammar" if args.constrained_choice else
                    "free generation, leading choice parser" if args.parse_leading_choice else
                    "free generation, exact answer letter"),
          requested=n,scored=scored,
          complete=scored==n,failure=failure,accuracy=correct/scored if scored else None,
          wilson_95=wilson(correct,scored) if scored else None,invalid=sum(row["prediction"]<0 for row in results),
          total_seconds=round(time.monotonic()-start,3),results=results)))
    if scored!=n:
        raise SystemExit(2)

if __name__=="__main__":
    main()
