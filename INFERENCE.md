# Connect MedGemma 2 and evaluate ClinIQ

## Local GPU or Colab

1. Sign into Hugging Face and request access on the [MedGemma 2 E4B model page](https://huggingface.co/google/medgemma-2-E4B-it). Accept the terms using the account that will run inference.
2. Create a read token with access to the gated model. Use `hf auth login` in your local terminal or the Hugging Face login cell in the [Colab notebook](https://colab.research.google.com/github/r11shi/cliniq/blob/main/MedGemma.ipynb). Keep the token in your own environment.
3. For the web app on the GPU machine, install `requirements-app.txt` and `requirements-med.txt`, then start `MED_LOCAL=1 python server.py`. PowerShell uses `$env:MED_LOCAL="1"` followed by `python server.py`. On laptops, check available hardware and memory first. The PyTorch setup in this repository and Google's quantized LiteRT-LM runtime have different requirements.
4. The chat exposes a per-session MedGemma opt-in when a model is configured. The chat route sends the question, a topic hint and the approved candidate card names; the server fetches personal history after tool selection. The separate MedGemma brief feature sends selected prior notes only after a separate confirmation.

## Local CPU using llama.cpp

Use a current llama.cpp build with Gemma 4 support and a compatible MedGemma 2 E4B GGUF. Set the server alias to `medgemma-2-e4b` and bind it to localhost. The app and evaluation tools use the same chat completion endpoint.

```bash
llama-server --model /path/to/medgemma-2-E4B-it-Q4_K_M.gguf --alias medgemma-2-e4b \
  --host 127.0.0.1 --port 8123 --ctx-size 2048 --parallel 1 --reasoning off
export MED_LLAMA_URL=http://127.0.0.1:8123
export MED_LLAMA_VARIANT="llama.cpp Q4_K_M"
# Set this to the GGUF repository commit used for the download.
export MED_LLAMA_REVISION=4f44cb925ca052cb7152d759c0edfcfea68a6116
python server.py
```

On Windows, run the corresponding `llama-server.exe` release in one terminal. In the terminal running ClinIQ set `$env:MED_LLAMA_URL="http://127.0.0.1:8123"` and use `$env:MED_LLAMA_VARIANT` and `$env:MED_LLAMA_REVISION` for the same labels above.

The 4-bit build uses different weights from Google's BF16 release. Record the quantization, commit, runtime and sample sizes alongside benchmark scores. [GGUF model card](https://huggingface.co/ggml-org/medgemma-2-E4B-it-GGUF)

## Connect Render to a Hugging Face Space

1. Create an eligible Gradio [ZeroGPU Space](https://huggingface.co/docs/hub/spaces-zerogpu). Stage the necessary files with `python stage_space.py worker-upload` and upload the **contents** of that folder to the Space.
2. Under Space **Settings → Variables and secrets**, add `HF_TOKEN` with gated checkpoint access and `MED_KEY` using a random secret of at least 32 characters. The app checks this key before requesting a GPU. Allocate a free quota or approved compute budget independently of Render.
3. On Render, add `MED_SPACE` with your Space ID (for example `your-account/cliniq-medgemma`) and set `MED_KEY` to the same secret. Set Render's `HF_TOKEN` if needed for access to a private Space or Hugging Face quota. Keep secrets out of chat, Git and screenshots. Share the Space ID and tell the collaborator where the credentials are already configured.
4. Sign in as a patient, enable the MedGemma toggle, and ask about a saved reading. A **MedGemma selected the lookup** caption indicates an accepted model route. A fallback caption means the app used the built-in lookup.

Without model access, chat still uses account-scoped records, arithmetic and the vetted educational cards. Gated weights and a configured worker are required to report actual MedGemma results.

## Run the evaluations

Run these using the model machine for local inference.

```bash
python benchmark.py 100 --dataset medmcqa > medmcqa-results.json
python benchmark.py 100 --dataset medqa > medqa-results.json
python eval_chat.py --runner rules --output buddy-rules-results.json
python eval_chat.py --runner local --output buddy-medgemma-results.json
```

For a small multiple-choice pilot on the local llama.cpp backend, use `python benchmark.py 30 --dataset medmcqa --constrained-choice --progress` and the same command with `medqa`. The grammar limits generation to a single A–D answer. This measures forced-choice accuracy. The default unconstrained command measures exact-letter response compliance as part of accuracy. Use `--parse-leading-choice` for an unconstrained decoder and a grader that accepts a clearly marked leading answer, including `Answer: B` and `The correct answer is **B**.`

From a machine with Space secrets configured, use `--space` on both benchmark commands and `--runner space` on the final workflow command. Install `requirements-app.txt` plus `datasets` on the evaluation machine. The GPU weights stay in the worker. Use a small sample initially to measure quota and latency. Zero requests a full dataset. The benchmark writes split, dataset fingerprint, sample size, model commit, invalid answers, latency, accuracy and a Wilson interval. It returns a failure status for interrupted runs and records the scored coverage. Compare provider metrics separately if their prompting and scoring setup differs.

| Layer | Evidence |
|---|---|
| Base medical knowledge | MedMCQA validation and MedQA test accuracy. Report coverage and invalid answers alongside accuracy. |
| Application workflow | Same authored cases for deterministic and MedGemma routes. Compare selected tools, exact source IDs, refusal routes, number comparisons and latency. Keep these results separate from clinical validation. |
| Real clinical usability | De-identified questions paired with source records and graded independently by clinicians. Score answer usefulness, unsupported claims, critical omissions, inappropriate reassurance, and time to correct handoff. Score English, Hindi and Marathi separately. Include a blinded general assistant baseline with identical records and instructions when comparing answer quality. |
| Workflow advantage | Measure how long patients need to find the source reading and share it, and whether reviewers can trace the answer and return feedback. Test these tasks across tools instead of assuming a better medical model. |

ChatGPT Health also supports connected health data. ClinIQ's intended advantage is the direct follow-up loop with an invited clinician, precise source links and control over shared check-ins. General medical knowledge superiority has not been tested. [ChatGPT Health](https://openai.com/index/launching-health-in-chatgpt/)

The small MedQuAD topic classifier suggests a topic when English questions need clarification. Its score measures retrospective topic labels on a grouped split. It does not measure clinical advice. The trained survey models remain available as cohort research. ClinIQ chat never calls them for personal predictions.
