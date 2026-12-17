# ClinIQ: understand your lab report, screen your risk, keep your health record

**Live demo:** https://cliniq-rr4u.onrender.com (free Render instance: the first load after idle takes about a minute)

## The problem

In India most people get blood test reports (HbA1c, sugar, cholesterol, CBC, kidney panel) they cannot interpret, usually in English, and chronic diseases like diabetes and hypertension stay undetected for years. Reports pile up in WhatsApp chats with no history, and generic symptom checkers ask 40 fixed questions and output a list of diseases with no measured accuracy.

## What ClinIQ does

A multilingual AI health assistant, *Sakhi* (सखी, "friend"), in **English, हिन्दी or मराठी** (typed or spoken):

1. **Explains your lab report.** Upload a PDF or photo. Every value is shown with the exact line it came from, you confirm it, and it is compared with ADA, ACC/AHA, NCEP and WHO guidelines in plain words.
2. **Screens risk for 5 chronic diseases** (diabetes, hypertension, heart disease, stroke, asthma) with calibrated ML validated on real national survey data. It says "uncertain" when it can't tell, and asks only the follow-up questions with the highest *expected information gain*.
3. **Checks warning signs first.** Emergencies are detected by fixed multilingual rules on your own words and values, even if every AI is down.
4. **Tells you what to do next.** A rule-based care level (emergency, urgent, soon, recheck, routine) and the specialist to see, with a "near me" map link.
5. **Keeps your health record.** Check-ups are saved, with key values (HbA1c, BP, cholesterol…) tracked over time; signing in makes the record available on any device.
6. **Shares with a doctor.** A SOAP-format summary with a QR code; the doctor checks each line against its source and adds notes.

**Who uses it:** people with a new lab report or a chronic-disease concern, community health workers screening patients, and doctors (a "For doctors" mode opens shared summaries or runs a case directly).

It is **screening and clinical decision support**, not a final diagnosis, and it never prescribes.

**New here? Read [GUIDE.md](GUIDE.md)** (also in the app under *How it works*): what it is, the method and the numbers, in 5 minutes.

**The assistant, Sakhi.** The chat is led by *Sakhi*, a bandage-heart character whose face reflects the step (thinking, concerned when a red flag fires, happy when the brief is ready). A progress bar shows the five steps: About you → Report → Questions → Results → Doctor brief.

**Accounts (optional).** Guests can do a full check-up. Signing in (email + password, PBKDF2-SHA256 hashes, HMAC-signed tokens) links check-ups to the account: they then open on any device and only for that account (a shared doctor brief still opens through its own link). Guest check-ups on the device are moved into the account on sign-in. Set `AUTH_SECRET` (falls back to `RECORD_KEY`) so tokens survive restarts.

## Architecture: each part does the job it is reliable at

```mermaid
flowchart LR
  U[Chat: text / voice<br/>EN · HI · MR] --> X[LLM extraction<br/>Gemini Flash-Lite / Gemma 4]
  R[Lab report PDF / photo] --> P[Deterministic parser<br/>+ vision model for photos]
  X --> S[Validated clinical state<br/>Pydantic, units, ranges]
  P -->|patient confirms| S
  U --> RF[Red-flag rules<br/>multilingual, no AI]
  S --> RF
  S --> ML[Calibrated risk models<br/>NHANES, conformal]
  ML --> EIG[Information-gain<br/>question selector]
  EIG --> U
  S --> G[Guideline findings]
  ML & G & RF --> F[Numbered facts]
  F --> W[LLM writes<br/>summary · brief · answers]
  W --> V[Grounding verifier]
  V --> O[Patient chat · Doctor brief]
```

| Component | Role | Why |
|---|---|---|
| **LLM router** (Gemini 3.5/3.1 Flash-Lite, Gemma 4, Groq, OpenRouter, MedGemma) | Understands Hindi/Marathi/English, writes explanations | Tries models in order and falls through on 503/429/unparseable output. Every reply records which model wrote it |
| **MedGemma 2** (optional, `MEDGEMMA_URL`) | First choice for the doctor brief when connected; not on the free live server (needs ~6 GB RAM) | Medical-domain model, self-hosted with llama.cpp; tested end to end locally (`evaluation/medgemma-integration/`) |
| **Risk models** | Numbers | Trained on real data, calibrated, auditable. LLMs never produce probabilities |
| **Red-flag engine** | Emergencies | Runs on raw words before any model. Model output can only add flags |
| **Grounding verifier** | Trust | Drops sentences with no citation, numbers not in the cited fact, medicine doses, definitive diagnoses or garbled script |

## Technical contributions (measured, not claimed)

1. **Lab-report-aware risk models with temporal validation.** NHANES (CDC national survey) 2013–2023, **29,951 adults** with labs, exam and questionnaire. Trained on 2013–March 2020 (21,798), tested on the newest cycle, **August 2021–August 2023** (8,153), never used for training or model selection.
2. **Missing-input robustness.** The models are trained with whole input groups randomly hidden, so they work for a patient with no report (questionnaire only) as well as with a full lab panel.
3. **Honest uncertainty.** Isotonic calibration plus class-conditional split-conformal prediction (α = 0.1). The app says "uncertain" when the data fit both outcomes, and refuses to be confident outside the training range.
4. **Information-gain questioning.** Each question maximises the expected reduction of summed binary entropy over the five calibrated estimates. Answer probabilities come from models trained on how NHANES respondents actually answered.
5. **Claim-level grounding.** LLM text is accepted sentence by sentence only if it cites the numbered facts and every number matches a cited fact.

## Results

### Risk models: NHANES 2021–23 temporal test (`evaluation/risk-models/nhanes-temporal.json`)

| Condition | Model (picked on calibration set) | AUROC (95% CI) | Logistic baseline | No lab report | Sens / spec when "likely" | ECE | Conformal coverage | Asian subgroup |
|---|---|---|---|---|---|---|---|---|
| Diabetes | average | 0.917 (0.909–0.926) | 0.906 | 0.773 | 0.78 / 0.86 | 0.014 | 87% | 0.924 |
| Hypertension | average | 0.813 (0.804–0.822) | 0.808 | 0.800 | 0.52 / 0.86 | 0.041 | 89% | 0.822 |
| Heart disease | average | 0.829 (0.817–0.843) | 0.823 | 0.807 | 0.55 / 0.87 | 0.009 | 88% | 0.862 |
| Stroke | logistic | 0.767 (0.746–0.787) | 0.768 | 0.757 | 0.30 / 0.90 | 0.007 | 90% | 0.800 |
| Asthma | logistic | 0.625 (0.606–0.645) | 0.626 | 0.614 | 0.16 / 0.93 | 0.011 | 94% | 0.574 |

The 2021–23 cycle did not ask family-history or chest-pain questions, and BP moved to an oscillometric device in 2017, so this test runs with those inputs missing. Asthma drops most because family history is one of its strongest signals.
**Earlier protocol, all questions asked** (train 2013–16, test 2017–18, n = 5,852; `nhanes-temporal-v1-test-2017-18.json`): diabetes 0.939, heart disease 0.894, hypertension 0.832, stroke 0.815, asthma 0.772.

**Honest notes:**
- Gradient boosting alone overfit the rarer conditions. Model choice (boosting, logistic or their average) was made on a held-out calibration set, and logistic regression won for stroke and asthma.
- Labels are physician-told diagnoses (self-reported), and treatment affects measured values. Drivers are associations, not causes.
- The subgroup results for stroke and heart disease rest on few positives.
- NHANES is a US population. There is no Indian clinical validation yet.

### MedGemma 2 benchmarks (`evaluation/benchmarks/`)

MedGemma 2 E4B, Q4_K_M GGUF, llama.cpp on 4 CPU threads. The answer is read from the model's next-token probabilities after the chat template with the assistant turn prefilled `The answer is "`, so there is no answer parsing and no invalid outputs. Every question, option and probability is saved in `*-trace.jsonl`.

| Benchmark | n | Accuracy (95% Wilson CI) | Majority-class baseline |
|---|---|---|---|
| MedQA (USMLE, 4 options, test set) | 1,273 (all) | **65.4%** (62.8–68.0) | 27.7% |
| PubMedQA (PQA-L, yes/no/maybe) | 1,000 (all) | **71.5%** (68.6–74.2) | 55.2% |
| MedMCQA (validation, 4 options) | 500 (seeded sample) | **55.2%** (50.8–59.5) | 32.0% |

## Run locally

```bash
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
(cd frontend && npm ci && npx next build)
GEMINI_API_KEY=... uvicorn cliniq.main:app --port 8000
```

Open http://localhost:8000. Without any API key, the red-flag rules, report PDF parsing, risk models, questions and brief data still work. Only the AI-written text needs a model.

Tests: `pip install pytest && python -m pytest tests`

Reproduce the models: `python ml/fetch_nhanes.py && python ml/build_dataset.py && pip install scikit-learn pandas && python ml/train_risk.py` (about 40 minutes on 4 CPU cores).

## Deploy (free, no VPS)

Render builds the `Dockerfile` (Node builds the static frontend, Python serves the API and the frontend) straight from GitHub. You don't manage a server.

- **Environment variables:** `GEMINI_API_KEY` (free key from aistudio.google.com); optional `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MEDGEMMA_URL`; `RECORD_KEY` (encrypts stored check-ups).
- **Free-plan limits:** the service sleeps after about 15 minutes idle, and its disk resets on restart. For persistent shared briefs, set `DATABASE_URL` to a free Neon Postgres.
- **Memory:** about 220 MB RAM in use, within the free 512 MB.

## Privacy and safety

- Accounts are optional: a guest check-up needs no name, phone or email; an account stores only a name, email and a salted password hash.
- Check-ups are encrypted at rest and expire after 30 days, and the user can delete them in one tap.
- Only de-identified facts are sent to model APIs.
- Hindi and Marathi safety wording is fixed text, not model output, and should be reviewed by native speakers before any pilot.

## Benchmarks still to run

- Triage vignettes (Semigran et al., BMJ 2015, 45 cases): the appendix PDF must be downloaded manually from PMC (PMC4496786).
- Hindi/Marathi extraction accuracy on a reviewed vignette set.

Version 1 (longitudinal check-ins) is preserved in `legacy/`.
