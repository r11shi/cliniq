# ClinIQ — understand your report, walk into your doctor visit prepared

**Live demo:** https://cliniq-rr4u.onrender.com (free Render instance: the first load after idle takes about a minute)

## The problem

In India, people often get a blood test report (HbA1c, sugar, cholesterol, CBC, kidney panel) from a diagnostic lab **before** they see a doctor, and the OPD consultation then lasts a few minutes. Patients don't know which values matter or whether they should go today, and they forget symptoms and family history in the room. Generic symptom checkers ask 40 fixed questions in English and give a list of diseases.

## What ClinIQ does

A chat assistant, in **English, हिन्दी or मराठी** (typed or spoken), that runs a five-minute pre-consultation check-up:

1. **Listens.** You describe what's wrong in your own words. It extracts readings, symptoms and history, and shows you what it understood.
2. **Reads your report.** Upload a PDF or photo. Every value is shown with the exact report line it came from, and you confirm it.
3. **Checks warning signs first.** Stroke, heart-attack, breathing, hypertensive and glucose emergencies are detected by fixed rules on your own words and values, even if every AI is down.
4. **Asks only what matters.** Each follow-up question is the one with the highest *expected information gain* across five conditions. Usually 1–6 questions, not 40.
5. **Explains.** Guideline findings (ADA, ACC/AHA, NCEP, WHO), calibrated estimates for diabetes, high BP, heart disease, stroke and asthma, and a plain-language explanation where every sentence cites its source.
6. **Hands over.** A SOAP-format doctor brief with a QR code. The doctor opens it, checks each line against its source and adds notes.

**Who uses it:** patients before a visit, community health workers doing intake with a patient, and doctors (a "For doctors" mode opens shared briefs or runs a case directly).

It does **not** diagnose or prescribe.

**New here? Read [GUIDE.md](GUIDE.md)** (also in the app under *How it works*): what it is, the method and the numbers, in 5 minutes.

**The assistant, Asha.** The chat is led by *Asha*, an illustrated character whose face reflects the step (thinking, concerned when a red flag fires, happy when the brief is ready). A progress bar shows the five steps: About you → Report → Questions → Results → Doctor brief.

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
| **MedGemma 2** (optional, `MEDGEMMA_URL`) | First choice for the doctor brief and report photos | Medical-domain model, self-hosted with llama.cpp |
| **Risk models** | Numbers | Trained on real data, calibrated, auditable. LLMs never produce probabilities |
| **Red-flag engine** | Emergencies | Runs on raw words before any model. Model output can only add flags |
| **Grounding verifier** | Trust | Drops sentences with no citation, numbers not in the cited fact, medicine doses, definitive diagnoses or garbled script |

## Technical contributions (measured, not claimed)

1. **Lab-report-aware risk models with temporal validation.** Trained on NHANES 2013–2016 (CDC national survey, 17,961 adults with labs, exam and questionnaire), tested on **NHANES 2017–2018**, a later cycle never used for training or model selection.
2. **Missing-input robustness.** The models are trained with whole input groups randomly hidden, so they work for a patient with no report (questionnaire only) as well as with a full lab panel.
3. **Honest uncertainty.** Isotonic calibration plus class-conditional split-conformal prediction (α = 0.1). The app says "uncertain" when the data fit both outcomes, and refuses to be confident outside the training range.
4. **Information-gain questioning.** Each question maximises the expected reduction of summed binary entropy over the five calibrated estimates. Answer probabilities come from models trained on how NHANES respondents actually answered.
5. **Claim-level grounding.** LLM text is accepted sentence by sentence only if it cites the numbered facts and every number matches a cited fact.

## Results

### Risk models: NHANES 2017–18 temporal test (`evaluation/risk-models/nhanes-temporal.json`)

| Condition | Model (picked on calibration set) | AUROC (95% CI) | Logistic baseline | No lab report | ECE | Conformal coverage | Asian-participant subgroup (positives) |
|---|---|---|---|---|---|---|---|
| Diabetes | average | 0.939 (0.931–0.947) | 0.931 | 0.831 | 0.007 | 91% | 0.940 (115) |
| Hypertension | average | 0.832 (0.822–0.842) | 0.828 | 0.820 | 0.035 | 89% | 0.854 (237) |
| Heart disease | average | 0.894 (0.881–0.906) | 0.896 | 0.882 | 0.010 | 92% | 0.905 (36) |
| Stroke | logistic | 0.815 (0.795–0.834) | 0.817 | 0.809 | 0.008 | 90% | 0.911 (12) |
| Asthma | logistic | 0.772 (0.753–0.794) | 0.772 | 0.759 | 0.005 | 88% | 0.682 (44) |

**Honest notes:**
- Gradient boosting alone overfit the rarer conditions. Model choice (boosting, logistic or their average) was made on a held-out calibration set, and logistic regression won for stroke and asthma.
- Labels are physician-told diagnoses (self-reported), and treatment affects measured values. Drivers are associations, not causes.
- The subgroup results for stroke and heart disease rest on few positives.
- NHANES is a US population. There is no Indian clinical validation yet.

### Medical QA pilot (v1, `evaluation/2026-12-16/`)

MedGemma 2 E4B (Q4 GGUF, CPU): MedQA 12/30, MedMCQA 15/30, with wide intervals. A larger GPU run is pending a Hugging Face token with MedGemma access. See [Benchmarks still to run](#benchmarks-still-to-run).

## Run locally

```bash
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
(cd frontend && npm ci && npx next build)
GEMINI_API_KEY=... uvicorn cliniq.main:app --port 8000
```

Open http://localhost:8000. Without any API key, the red-flag rules, report PDF parsing, risk models, questions and brief data still work. Only the AI-written text needs a model.

Tests: `pip install pytest && python -m pytest tests`

Reproduce the models: `python ml/fetch_nhanes.py && python ml/build_dataset.py && pip install scikit-learn pandas && python ml/train_risk.py` (about 1 minute on a laptop CPU).

## Deploy (free, no VPS)

Render builds the `Dockerfile` (Node builds the static frontend, Python serves the API and the frontend) straight from GitHub. You don't manage a server.

- **Environment variables:** `GEMINI_API_KEY` (free key from aistudio.google.com); optional `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MEDGEMMA_URL`; `RECORD_KEY` (encrypts stored check-ups).
- **Free-plan limits:** the service sleeps after about 15 minutes idle, and its disk resets on restart. For persistent shared briefs, set `DATABASE_URL` to a free Neon Postgres.
- **Memory:** about 220 MB RAM in use, within the free 512 MB.

## Privacy and safety

- No account, name, phone or email.
- Check-ups are encrypted at rest and expire after 30 days, and the user can delete them in one tap.
- Only de-identified facts are sent to model APIs.
- Hindi and Marathi safety wording is fixed text, not model output, and should be reviewed by native speakers before any pilot.

## Benchmarks still to run

- MedQA / MedMCQA / PubMedQA with n ≥ 500 on a free Kaggle/Colab GPU (needs a Hugging Face token with MedGemma terms accepted).
- Triage vignettes (Semigran et al., BMJ 2015, 45 cases): the appendix PDF must be downloaded manually from PMC (PMC4496786).
- Hindi/Marathi extraction accuracy on a reviewed vignette set.

Version 1 (longitudinal check-ins) is preserved in `legacy/`.
