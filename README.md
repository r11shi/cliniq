# ClinIQ · Adaptive visit preparation

[Deploy to Render](https://render.com/deploy?repo=https://github.com/r11shi/cliniq) · [Open MedGemma GPU notebook](https://colab.research.google.com/github/r11shi/cliniq/blob/main/MedGemma.ipynb)

A student research prototype for people with established conditions preparing for follow-up. Use public or de-identified information only. No clinical validation, triage, prescriptions or treatment recommendations.

## Run now

With Python 3.12 run `python server.py` from this folder and open http://127.0.0.1:8000. No packages needed for the core app. Select any combination of heart failure, prior stroke, hypertension, diabetes and asthma. English, Marathi and Hindi prompts change by topic. Dictation depends on browser speech services, microphone permissions and locale availability. Audio may leave the device. Type for privacy. Print a visit brief without model scores.

For heart failure only, compare previous and current measurements in the displayed units. Leave unknown values blank. Research output uses current values only. Previous measurements provide arithmetic context, never longitudinal predictions. Training bounds are not healthy reference ranges. The safety checkbox interrupts the workflow based on self-report. It cannot detect emergencies in text, assess severity or guarantee safety. See [NHS stroke](https://www.nhs.uk/conditions/stroke/symptoms/), [heart attack](https://www.nhs.uk/conditions/heart-attack/) and [India emergency services](https://112.gov.in/).

## Model connection

Browser input → evidence per topic → Gaussian Bayes updates and logistic contributions for eligible heart failure cases → constrained MedGemma agenda selection and symptom quotes → clinician review. Manual values drive both statistical models. No imputation from the LLM. No scores for the other conditions. MedGemma does not diagnose. Even exact quotes may omit context or negation. Verify against the full note.

The core app keeps case state in page memory. Clear all before leaving. Printed files and browser services are outside that boundary. Clicking MedGemma and confirming submits both reports, selected topics, answers, notes, language and model terms to the server. No application database or body logs. Hosting providers may log metadata. Do not use identifiable data.

### Deployment options

1. Render Blueprint from this repo uses render.yaml on Free. The Render account owner must confirm deployment. Free web services may sleep. The core works without weights. AI requests return 503 unless configured.
2. For a full session use the Colab link above with GPU access, or accept the [MedGemma 2 E4B terms](https://huggingface.co/google/medgemma-2-E4B-it), install requirements-med.txt in a separate environment, run `hf auth login`, set MED_LOCAL=1 and start server.py. Weights load on first request. GPU access, memory, runtime and free capacity are unverified. No model weights in this repo.
3. To connect Render to a separate worker, run that same local setup with WORKER_KEY set to a long random secret. Put the worker behind trusted HTTPS. Set Render MED_URL to its complete https://host/api/review and MED_KEY to the same secret. Never put credentials in client code. Keep the gateway access-controlled before enabling remote inference. One concurrent job per process, 180 second upstream timeout. Public deployment requires additional authentication, quotas, production serving, privacy review and clinical oversight. Colab is for interactive testing only.

### Reproduce results

Install requirements.txt then run `python train.py`. This rebuilds web/model.js including metrics and fitted parameters. Optional MySQL aggregate history via `python export_sql.py > metrics.sql` followed by `mysql -u USER -p DATABASE < metrics.sql`. No case storage.

[UCI Heart Failure Clinical Records](https://archive.ics.uci.edu/dataset/519/heart+failure+clinical+records), Chicco & Jurman (2020), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via [CSV mirror](https://github.com/yvmeli/heart_failure_clinical_records/blob/main/heart_failure_clinical_records_dataset.csv). Line endings normalized. Source checksum, row count, uniqueness and completeness checked. [Related paper](https://doi.org/10.1186/s12911-020-1023-5). Our 90-day task differs from the paper.

299 records → 256 with ascertainable outcome, 69 deaths by day 90. Excluded 43 censored before day 90. Time and event only define labels and eligibility. Pooled out-of-fold estimates from five stratified folds, seed 42. Scaling fitted inside folds. No external test. Refit on all eligible rows for browser inference.

| Model | AUROC | Average precision | Brier ↓ |
|---|---:|---:|---:|
| Fold prevalence | .4910 | .2653 | .1969 |
| EF + creatinine logistic | .6718 | .4352 | .1856 |
| Add age + sodium logistic | .6984 | .5075 | .1736 |
| Four-feature Gaussian NB | .7311 | .4879 | .1823 |

Bayes starts at cohort prevalence and sequentially adds class log likelihood ratios for available features in displayed order. Conditional independence and Gaussian assumptions may distort estimates. Intermediate partial-input scores have no validation. Small historical cohort, informative censoring and population shift limit generalization. Neither discrimination nor a Brier score demonstrates clinical utility.

Run `python benchmark.py 100` in the model environment for a seeded [MedMCQA](https://huggingface.co/datasets/openlifescienceai/medmcqa) validation sample. Strict single-letter scoring, invalid responses count as errors. No MedGemma accuracy claimed. This English knowledge test cannot validate multilingual symptom extraction. Next evaluate clinician-annotated de-identified notes per language for span accuracy, negation, omissions, question relevance, latency and failure rate. Compare against the deterministic agenda before any pilot.

For browser regression checks install playwright, run `playwright install chromium` then `python test_app.py`. CHROME can point to an installed binary. Checks cover UI behavior and Python/browser parity, not live audio, hosted deployment or model inference.
