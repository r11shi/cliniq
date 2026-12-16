# ClinIQ v2 — Improvement Plan

## 1. Where we are (honest audit)

| | **Arogya** (`r11shi/arogya`) | **ClinIQ** (`r11shi/cliniq`) |
|---|---|---|
| UI | Polished Next.js 16 + Tailwind + shadcn, 10 pages, dark mode | Plain HTML/JS, functional but basic |
| ML | XGBoost + SHAP trained on **synthetic** data (6,000 generated patients) | Real data: UCI heart failure (AUROC .73), CDC BRFSS 253k (AUROC .73–.76) |
| Reasoning | Hand-weighted symptom graph (made-up weights) | Bounded tool-routing, citation validation |
| LLM | z.ai GLM (generic) | MedGemma 2 E4B, run locally (GGUF) |
| Benchmarks | None real | MedQA/MedMCQA pilot, n=30 (too small to be convincing) |
| Vitals | Simulated wearable data | None |
| Use case | Generic symptom checker | Drifted into a check-in logger: the diagnostic story got lost |

**Takeaway:** Arogya has the look, ClinIQ has the honest engine. Neither has a sharp use case. v2 = **Arogya's frontend + ClinIQ's backend**, rebuilt around one clear workflow. Drop everything synthetic.

## 2. The use case (not a generic symptom checker)

**"ClinIQ — pre-consultation clinical copilot for chronic cardiometabolic and respiratory care."**

A patient (or an ASHA/frontline health worker helping them) arrives with **a lab report + symptoms in their own language**. In ~3 minutes ClinIQ:

1. **Reads the report.** Upload a photo or PDF of a CBC/HbA1c/lipid/KFT report. MedGemma (multimodal) extracts structured values with units and reference ranges. The patient confirms them.
2. **Listens.** Symptoms by voice or text in English, Hindi or Marathi, extracted into a validated clinical state (Pydantic).
3. **Asks only what matters.** It picks the next question by **expected information gain**, the one that most reduces uncertainty across the five conditions, rather than a fixed questionnaire.
4. **Estimates risk with calibrated ML** trained on **real NHANES lab + exam data**, with uncertainty. It abstains when inputs fall out of distribution.
5. **Runs a red-flag check independent of the LLM** (stroke FAST, ACS, hypertensive crisis, DKA, severe asthma) that can override everything.
6. **Produces two outputs:**
   - **Patient view**, in their language: what was found, what's abnormal, when to see whom, and questions to ask the doctor.
   - **Doctor brief** (SOAP-style, shareable via QR/link): extracted labs with trends, the risk table with model provenance, red flags, and what is still unknown. **Every sentence carries a source chip**: report value, patient answer, model output or guideline.

**Two modes, one engine.** *Patient mode* (primary) is guided, multilingual and voice-first, with plain-language output. *Doctor mode* (secondary) lets a clinician open a shared brief, or enter a case directly with a lab report and quick fields. It then gets the risk table, red flags and missing-information list, and can edit or sign off the brief. Doctor mode is mostly a different view of the same state. It adds little build cost and makes the demo stronger.

The five conditions from the synopsis stay: **heart disease, stroke, hypertension, diabetes, asthma**.

Why this is defensible: India has high cardiometabolic burden and doctor visits of a few minutes. The value is in **arriving prepared**, not in "AI diagnosis". This also keeps us clear of claiming to diagnose.

## 3. Architecture: hybrid ML + LLM + agent

```mermaid
flowchart LR
  V[Voice / text<br/>EN·HI·MR] --> O
  R[Lab report<br/>photo / PDF] --> X[MedGemma 2<br/>report extraction]
  X --> S
  O[Orchestrator agent<br/>fast LLM, tool calling] --> S[Clinical state<br/>Pydantic, validated]
  S --> RF[Red-flag engine<br/>deterministic, independent]
  S --> ML[Risk models<br/>NHANES-trained, calibrated]
  ML --> EIG[Next-question selector<br/>expected information gain]
  EIG --> O
  S --> MG[MedGemma 2<br/>clinical reasoning + brief]
  ML --> MG
  RF --> G
  MG --> G[Grounding verifier<br/>every claim → source]
  G --> P[Patient view<br/>own language]
  G --> D[Doctor brief<br/>SOAP + QR]
```

**Division of labour. Each part does what it is best at:**

| Component | Role | Why not the others |
|---|---|---|
| **Fast general LLM** (see the LLM router below) | Multilingual conversation, translation, extraction from free text, tool orchestration | Fast, strong at Hindi and Marathi. MedGemma 4B is slow on CPU and weaker multilingually |
| **MedGemma 2** | Reading lab report images, medical reasoning, drafting the doctor brief | Medical-domain model, the core requirement |
| **Classical ML** | Risk numbers | Calibrated and auditable. LLMs shouldn't produce probabilities |
| **Rules** | Red flags | Must never depend on a model being up or being right |
| **Verifier** | Rejects LLM sentences with no supporting evidence in the state | Hallucination control: the main "trustable" feature |

### LLM router (free tiers, researched Dec 2026)

Google no longer publishes official free-tier numbers. These are third-party measurements, so they must be verified in AI Studio or the Groq console once keys exist:

| Provider / model | Free limit (reported) | Role in ClinIQ |
|---|---|---|
| **Gemma 4 via Gemini API** (same Google key) | ~30 RPM, **~14,400 req/day** | **Default workhorse**: conversation, symptom extraction, translation, tool calls |
| **Gemini Flash-Lite** (3.x) | ~15 RPM, **~500 req/day** | Harder turns: Marathi/Hindi nuance, final patient summary |
| Gemini Flash (3.x) | ~5 RPM, **~20 req/day** | Too small to rely on, so not used |
| **Groq** (Llama / Qwen / gpt-oss) | **10 RPM, 100 req/day** from Dec 14, 2026 (was 1,000) | Fallback when Google returns 429 |
| **OpenRouter `:free` models** | 20 RPM, **50 req/day** (1,000 after a one-time $10 credit) | Last-resort fallback |
| **MedGemma 2 E4B** (our own HF Space, llama.cpp) | No quota, CPU-bound (~5–10 s/call) | Report reading, clinical reasoning, doctor brief |

The router tries providers in order and falls through on 429 or timeout. Every reply records which model produced it, so the UI and logs are honest. Budget: about 6–8 LLM calls per patient session, so Gemma's quota alone covers well over 1,000 sessions/day. **Benchmarks never burn API quota.** They run MedGemma/Gemma on a Kaggle/Colab GPU.

## 4. Technical innovations (measurable, not buzzwords)

1. **Information-gain questioning.** Choose the next question to maximise expected reduction in entropy across the five condition posteriors. *Measure:* questions needed to reach a stable assessment against a fixed questionnaire on the benchmark vignettes.
2. **Lab-report-aware risk models with temporal validation.** Train on NHANES 2015–16 and test on 2017–18 (a different survey cycle). The test is out-of-time, not a random split. Features come from real labs (HbA1c, glucose, lipids, creatinine, BP, BMI, age, sex, smoking). Labels come from physician-told diagnoses. **Calibrated** with isotonic regression, and **split-conformal** sets so the app can say "uncertain" honestly.
3. **Grounded generation with a claim verifier.** MedGemma's brief is parsed into claims, and each must cite an ID in the clinical state. Unsupported claims are dropped and counted. *Measure:* grounding rate, unsupported-claim rate.
4. **Safety layer independent of the AI.** Red-flag rules run before and after the LLM. *Measure:* emergency sensitivity on vignettes, which must reach 100% on emergent cases. Report it.

## 5. Benchmarks (real, public, comparable to published numbers)

| What | Benchmark | Compared against |
|---|---|---|
| **Triage + diagnosis of the whole system** | **Semigran et al., BMJ 2015: 45 standardized patient vignettes**, plus Hill et al. 2020 if obtainable | Published: 23 symptom checkers got triage right ~57% and diagnosis top-3 ~51%. Physicians ~72% top-1 (Semigran 2016) |
| **MedGemma knowledge** | MedQA (USMLE), MedMCQA (Indian PG entrance), PubMedQA, with **n ≥ 500 each** on a free Kaggle/Colab T4 | Google's model card numbers, plus our CPU GGUF build. Shows the quantization cost honestly |
| **Report extraction** | Real public sample lab reports (plus Arogya's CBC PDF), hand-labelled field by field | Field-level exact match / F1 |
| **Multilingual** | The same vignettes translated to Hindi/Marathi and **checked by a team member** | Accuracy drop EN→HI→MR |
| **Risk models** | NHANES temporal holdout | AUROC, AUPRC, Brier, calibration plot, versus a "fold prevalence" baseline |
| **Ablation (the money table)** | Vignettes under: LLM only / LLM + ML / + EIG questions / + verifier / full | Shows *each component earns its place* |

All runs write JSON with seeds, model revisions, per-item predictions and Wilson CIs, as the current repo already does. A **/evidence** page in the app renders these results live.

## 6. Free deployment

| Piece | Host | Notes |
|---|---|---|
| Next.js frontend | **Vercel free**, or static export served by FastAPI | Static export means one Render service and simpler CORS |
| FastAPI backend + ML (sklearn, small) | **Render free** (512 MB) | Models ~few MB; cold starts ~30–50 s (warn before demo) |
| MedGemma 2 E4B (Q4 GGUF, llama.cpp) | **Hugging Face Space, free CPU** (16 GB RAM) | ~5–10 s per call. Fine for the brief and report reading. Option: run on a laptop + tunnel during the demo |
| Fast LLM | Gemini API free tier | Needs an API key (Render secret) |
| Database | SQLite locally, Neon Postgres free in production | Already supported |
| Benchmarks | Kaggle free GPU (30 h/week) or Colab | Needs a Hugging Face token with MedGemma terms accepted |

If MedGemma's Space is asleep or down, the app still works: rules + ML + Gemini, with a banner saying "MedGemma offline". Never fake it.

## 7. What we cut / reuse

- **Reuse from Arogya:** the Next.js shell, design system, pages for landing, auth, assess, chat, records, doctor and dashboard, the LanguageContext, and `document_extractor.py` (pdfplumber).
- **Delete from Arogya:** synthetic training, hand-weighted knowledge graph, simulated vitals, AQI (off-topic), z.ai client.
- **Reuse from ClinIQ:** FastAPI security middleware, encrypted records, the MedGemma/llama.cpp backend, the benchmark runner, i18n strings, `train.py`/`train_survey.py` (kept as supplementary models).
- **Demote from ClinIQ:** longitudinal check-ins become a "history" tab, since past reports feed trend comparison. Remove the invite-code flow and replace it with share-brief-by-link.

## 8. Build order (~priority, each step ends in something demoable)

1. **Data + models (day 1):** NHANES download script → feature table → 5 calibrated models + conformal → `models/*.json` and metrics. (Asthma, CHF and stroke labels come from NHANES MCQ; HTN and diabetes from BPQ/DIQ plus measured values.)
2. **Backend core (day 1–2):** clinical state schema → red-flag engine → EIG question selector → `/api/session` endpoints. Unit tests.
3. **LLM layer (day 2):** Gemini orchestrator with tools; MedGemma client (llama.cpp HTTP) for report extraction + brief; grounding verifier.
4. **Frontend (day 2–3):** port Arogya UI. New flow: *Upload report → Confirm values → Conversational intake → Results (patient) → Doctor brief (QR)*. Add an `/evidence` page.
5. **Benchmarks (day 3):** vignette harness + ablations; MedQA/MedMCQA/PubMedQA at n ≥ 500 on GPU; extraction eval.
6. **Deploy + demo (day 4):** Render + HF Space + Vercel, a smoke test, a recorded demo video, and a README/report refresh.

## 9. Risks / honest limits

- NHANES is a US population. Say so. There is no Indian clinical validation.
- Vignette benchmarks measure vignette performance, not patient outcomes.
- Free-tier CPU MedGemma is slow, so the UX streams progress so a 10 s wait feels fine.
- This is a decision-support prototype, not a diagnostic device, and no prescriptions.

## 10. Needed from the team

- A **Gemini API key** (free, aistudio.google.com), and optionally **Groq** / **OpenRouter** keys for fallback. These go through the secure credential form, never in chat.
- A **Hugging Face token** with the MedGemma terms accepted, for GPU benchmarks + the Space. Also via the secure form. (A token pasted in chat must be revoked and replaced.)
- Someone fluent in **Hindi/Marathi** to check about 45 translated vignettes. About an hour of work.
