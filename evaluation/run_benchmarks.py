"""Run MedQA, MedMCQA and PubMedQA against an OpenAI-compatible llama.cpp server.

Usage
  python evaluation/run_benchmarks.py --data DIR --url http://127.0.0.1:8080 --n 500 --dataset medqa

Data files (downloaded from Hugging Face, not redistributed here)
  DIR/medqa_test.jsonl         GBaker/MedQA-USMLE-4-options  phrases_no_exclude_test.jsonl
  DIR/medmcqa_val.parquet      openlifescienceai/medmcqa      data/validation-*.parquet
  DIR/pubmedqa_labeled.parquet qiaojin/PubMedQA               pqa_labeled/train-*.parquet

Scoring. The prompt uses the server's own chat template with thinking off. The assistant turn is
prefilled with `The answer is "` (chosen because it puts ~100% of next-token
probability on a valid label in a 10-item format check, not by accuracy), and the prediction is the valid label (A-D, or yes/no/maybe) with
the highest next-token log-probability among the top 20 tokens. Temperature 0, no chain of thought.
If no valid label is in the top 20 the item counts as wrong ("invalid"). Each item's label
log-probabilities are kept in the trace file for auditing.
"""
import argparse
import hashlib
import json
import math
import random
import statistics
import time
from collections import Counter
from pathlib import Path

import httpx

SEED = 42
SYSTEM = "You are a medical expert answering exam questions."


def wilson(k, n, z=1.96):
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    r = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(max(0, c - r), 4), round(min(1, c + r), 4)]


def load(name, data):
    if name == "medqa":
        rows = [json.loads(l) for l in open(data / "medqa_test.jsonl")]
        items = [dict(id=str(i), question=r["question"], options=[r["options"][k] for k in "ABCD"],
                      gold="ABCD"[("ABCD").index(r["answer_idx"])]) for i, r in enumerate(rows)]
        meta = dict(dataset="GBaker/MedQA-USMLE-4-options", split="test", file="phrases_no_exclude_test.jsonl")
    elif name == "medmcqa":
        import pandas as pd
        df = pd.read_parquet(data / "medmcqa_val.parquet")
        items = [dict(id=r.id, question=r.question, options=[r.opa, r.opb, r.opc, r.opd], gold="ABCD"[int(r.cop)])
                 for r in df.itertuples()]
        meta = dict(dataset="openlifescienceai/medmcqa", split="validation", file="data/validation-00000-of-00001.parquet")
    else:
        import pandas as pd
        df = pd.read_parquet(data / "pubmedqa_labeled.parquet")
        items = [dict(id=str(r.pubid), question=r.question, context="\n".join(r.context["contexts"]),
                      gold=r.final_decision) for r in df.itertuples()]
        meta = dict(dataset="qiaojin/PubMedQA", split="pqa_labeled (all 1000)", file="pqa_labeled/train-00000-of-00001.parquet",
                    setting="reasoning-required (abstract context given, long answer hidden)")
    return meta, items


def prompt(name, it):
    if name == "pubmedqa":
        return (f"Context:\n{it['context']}\n\nQuestion: {it['question']}\n\n"
                "Based on the context, answer the question with exactly one word: yes, no, or maybe.")
    opts = "\n".join(f"{l}. {o}" for l, o in zip("ABCD", it["options"]))
    return (f"{it['question']}\n\n{opts}\n\n"
            "Answer with the letter of the single best option (A, B, C or D) and nothing else.")


PREFILL = 'The answer is "'


def ask(client, url, name, it, labels):
    """Chat template from the server, assistant turn prefilled with PREFILL, read the next token."""
    msgs = [dict(role="system", content=SYSTEM), dict(role="user", content=prompt(name, it))]
    text = client.post(url + "/apply-template", timeout=60,
                       json=dict(messages=msgs, chat_template_kwargs={"enable_thinking": False})).json()["prompt"]
    r = client.post(url + "/completion", timeout=600,
                    json=dict(prompt=text + PREFILL, n_predict=1, temperature=0, n_probs=20, cache_prompt=False))
    r.raise_for_status()
    body = r.json()
    top = body["completion_probabilities"][0]["top_logprobs"]
    scores = {}
    for t in top:
        tok = t["token"].strip().lower() if name == "pubmedqa" else t["token"].strip().upper()
        if tok in labels and tok not in scores:
            scores[tok] = round(t["logprob"], 4)
    usage = dict(prompt_tokens=body.get("tokens_evaluated"))
    if not scores:  # no valid label among the top 20 tokens: counted as wrong
        return None, {}, body.get("content"), usage
    return max(scores, key=scores.get), scores, body.get("content"), usage


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dataset", choices=["medqa", "medmcqa", "pubmedqa"], required=True)
    ap.add_argument("--n", type=int, default=500)
    ap.add_argument("--data", type=Path, required=True)
    ap.add_argument("--url", default="http://127.0.0.1:8080")
    ap.add_argument("--model", default="google/medgemma-2-E4B-it")
    ap.add_argument("--runtime", default="llama.cpp server, GGUF Q4_K_M (ggml-org/medgemma-2-E4B-it-GGUF), CPU")
    ap.add_argument("--out", type=Path, default=Path("evaluation/benchmarks"))
    args = ap.parse_args()

    meta, items = load(args.dataset, args.data)
    labels = ["yes", "no", "maybe"] if args.dataset == "pubmedqa" else list("ABCD")
    random.Random(SEED).shuffle(items)
    items = items[:args.n]
    args.out.mkdir(parents=True, exist_ok=True)
    trace_path = args.out / f"{args.dataset}-trace.jsonl"
    done = {}
    if trace_path.exists():  # resume
        for l in open(trace_path):
            t = json.loads(l)
            done[t["id"]] = t
    client = httpx.Client(trust_env=False)
    with open(trace_path, "a") as trace:
        for i, it in enumerate(items):
            if it["id"] in done:
                continue
            t0 = time.time()
            pred, scores, raw, usage = ask(client, args.url, args.dataset, it, labels)
            rec = dict(id=it["id"], gold=it["gold"], pred=pred, correct=pred == it["gold"], scores=scores,
                       raw=raw, prompt_tokens=usage.get("prompt_tokens"), seconds=round(time.time() - t0, 2))
            trace.write(json.dumps(rec) + "\n")
            trace.flush()
            done[it["id"]] = rec
            if (i + 1) % 25 == 0:
                acc = sum(r["correct"] for r in done.values()) / len(done)
                print(f"{args.dataset} {len(done)}/{len(items)} acc={acc:.3f}", flush=True)

    recs = [done[it["id"]] for it in items]
    k = sum(r["correct"] for r in recs)
    n = len(recs)
    gold = Counter(r["gold"] for r in recs)
    majority = gold.most_common(1)[0]
    per_class = {l: dict(n=gold[l], recall=round(sum(r["correct"] for r in recs if r["gold"] == l) / gold[l], 4))
                 for l in labels if gold[l]}
    result = dict(
        meta, model=args.model, runtime=args.runtime, n=n, correct=k, accuracy=round(k / n, 4), wilson_95=wilson(k, n),
        seed=SEED, sample=f"first {n} after random.Random({SEED}).shuffle of the full split",
        sample_ids_sha256=hashlib.sha256(",".join(r["id"] for r in recs).encode()).hexdigest(),
        decoding="direct answer, no chain of thought: assistant prefilled with 'The answer is \"'; prediction = valid label with the highest next-token log-probability (top 20); thinking off",
        invalid=sum(r["pred"] is None for r in recs),
        prediction_counts=dict(Counter(r["pred"] for r in recs)), gold_counts=dict(gold), per_class=per_class,
        majority_class_baseline=dict(label=majority[0], accuracy=round(majority[1] / n, 4)),
        chance=round(1 / len(labels), 4),
        median_seconds=statistics.median(r["seconds"] for r in recs),
        run_date=time.strftime("%Y-%m-%d"),
        trace=str(trace_path.name),
    )
    (args.out / f"{args.dataset}.json").write_text(json.dumps(result, indent=2))
    print(json.dumps({x: result[x] for x in ["dataset", "n", "accuracy", "wilson_95", "invalid", "prediction_counts"]}))


if __name__ == "__main__":
    main()
