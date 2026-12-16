# ClinIQ MedGemma 2 pilot

**Run date** December 16, 2026

## Checkpoint and runtime

The run used MedGemma 2 E4B-it text inference through llama.cpp build b13359. The model was the Q4_K_M GGUF conversion from `ggml-org/medgemma-2-E4B-it-GGUF`, revision `4f44cb925ca052cb7152d759c0edfcfea68a6116`. The downloaded file's SHA-256 was `dd1faa93f7ad4c163101340870d38a33d16d1006701290d96fc515fe5341da6f`. The model server used CPU inference with thinking disabled. No Hugging Face credential is needed by the local server after the download.

## App evaluation

The Chromium integration test passed with a real routed MedGemma reply in the patient conversation. It also exercised logging with confirmation, comparisons with links to source check-ins, private per-account history, clinician sharing and revocation, and fallback handling.

On 22 authored scenarios, both the built-in tools and the MedGemma-enabled workflow returned the expected tool and sources on all 22. In the MedGemma-enabled run, 17 cases accepted MedGemma tool plans. Three emergency-phrase examples and two requests about changing medication bypassed inference and used fixed responses. Median elapsed time for the 17 model-routed cases was 6.019 seconds on this CPU. The accepted plans supply a route and source selection. The server supplies measurement values, comparisons and reference text. The set is a regression check for the workflow and does not measure patient outcomes or general medical safety.

## Benchmark design

For each dataset, the runner drew 30 examples from the named split with shuffle seed 42. Both decoding settings used the same examples and answer key. The first scored run limited output to one of A–D with a grammar. This ensured a scorable response but heavily favored option A on the MedQA sample. The leading-answer run used free generation and scored only an explicit answer. A spot-check found that the initial scorer rejected a valid letter before a newline. I corrected the parser and reran both suites with the same prompt, generation settings and examples. The table uses the corrected run. Missing or ambiguous answer letters count as incorrect. Exact per-question predictions, invalid counts, confidence intervals, and timing are in the JSON reports. Fixtures for the app were constructed separately and were never part of model training.

| Benchmark | Split | Decoder | Correct | Accuracy | 95% Wilson interval | Invalid | Median seconds |
|---|---|---|---:|---:|---:|---:|---:|
| MedMCQA | validation | Constrained | 10/30 | 33.3% | 19.2%–51.2% | 0 | 5.10 |
| MedMCQA | validation | Leading Answer | 15/30 | 50.0% | 33.2%–66.8% | 5 | 6.15 |
| MedQA (USMLE 4-option) | test | Constrained | 12/30 | 40.0% | 24.6%–57.7% | 0 | 5.00 |
| MedQA (USMLE 4-option) | test | Leading Answer | 6/30 | 20.0% | 9.5%–37.3% | 23 | 6.15 |

The result is sensitive to formatting and decoding. A 30-question sample per split produces wide uncertainty. Google's published results use a different checkpoint precision, evaluation configuration and sample coverage. These experiments provide no evidence for a diagnostic workflow, treatment recommendation or patient outcome. The scripted workflow demonstrates useful retrieval and handoff behavior on its test cases, and it cannot measure the value MedGemma adds on unseen requests because both versions passed the fixtures.

[Model card and published benchmarks](https://developers.google.com/health-ai-developer-foundations/medgemma/model-card) · [Exact GGUF revision](https://huggingface.co/ggml-org/medgemma-2-E4B-it-GGUF/tree/4f44cb925ca052cb7152d759c0edfcfea68a6116)
