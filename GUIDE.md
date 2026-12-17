# ClinIQ in 5 minutes

## What it is
**ClinIQ is a multilingual AI health assistant for lab reports and chronic-disease risk.**
You chat with **Sakhi** (सखी, "friend") in English, Hindi or Marathi, upload a blood report or describe how you feel, and get:

1. **Your report explained.** Every value is read from the PDF or photo, shown with its source line, and compared with official guidelines (ADA, ACC/AHA, WHO…), in plain words.
2. **Risk screening for 5 chronic diseases:** diabetes, hypertension, heart disease, stroke and asthma. The percentages are calibrated, and it says "uncertain" when the data is too thin.
3. **What to do next.** A care level (emergency → routine) and which specialist to see, with a "near me" search.
4. **Safety first.** Emergency signs (chest pain at rest, stroke signs…) immediately trigger "call 112 / 108".
5. **A personal health record.** Every check-up is saved; you can see HbA1c, BP and cholesterol change over time (with sign-in), and share a one-page doctor summary by QR.

It is **screening and decision support**, not a final diagnosis, and it never prescribes.

## The pitch (30 seconds)
> Most Indians get lab reports they can't read, in a language they don't think in. Diabetes and hypertension go
> unnoticed for years. ClinIQ reads the report, explains it in Hindi/Marathi/English, screens risk for five chronic
> diseases with ML tested on real national survey data, tells you which doctor to see, and keeps a record you can share.
> LLMs handle language; validated ML handles numbers; fixed rules handle emergencies.

## How it works (simple version)
Each part does only what it is good at:

| Part | Job | Why |
|---|---|---|
| **Safety rules** (plain code) | Spot emergencies in your words, in all 3 languages | Rules don't hallucinate, so they run first |
| **Guideline checker** (plain code) | "HbA1c 7.1% is in the diabetes range" | Thresholds come straight from published guidelines |
| **ML risk models** | The risk percentages | Measured on real people, not guessed by a chatbot |
| **Question picker** | Asks the question that reduces uncertainty most | 4–6 questions instead of 40 |
| **Care engine** (rules) | Emergency / see a doctor soon / routine, plus the specialist | Severity comes from rules, not from the LLM |
| **LLM** (Gemini / Gemma 4, MedGemma for doctor briefs) | Understands what you type, explains in your language | Language is what LLMs are good at |
| **Fact checker** | Deletes any LLM sentence not backed by a numbered fact | The explanation can't invent numbers or diagnoses |

**The LLM never makes up a number.** If every AI provider is down, the app still answers: values are read by the
report parser and the summary is written by rules.

---

## The ML, explained (read this before the viva)

### 1. The data: why NHANES?
**NHANES** (National Health and Nutrition Examination Survey, US CDC) is a national survey where each person
answers a questionnaire, **is measured by trained staff** (BP, weight, waist) **and gives blood** (HbA1c, glucose,
cholesterol, creatinine, blood count…). We need all three on the *same person* to learn "these values → this disease".

| Option | Why not |
|---|---|
| Kaggle "diabetes.csv" (Pima, 768 rows, 1988) | Tiny, one community, women only, very old. Most student projects use it. |
| UCI heart dataset (303 rows, 1988) | Tiny and old. |
| Indian surveys (NFHS-5, LASI) | NFHS has only finger-prick glucose and BP, with no HbA1c, lipids or kidney tests. LASI needs a data-access application and has a smaller lab panel. Good for future validation, not available to us today. |
| Hospital records (MIMIC etc.) | ICU patients, not the general public; needs credentialed access. |
| **NHANES** | Free, public, real lab tests, national sample, a new round every ~2 years, used in thousands of papers. |

**"Isn't it old?"** No. We use the four most recent rounds: **2013–14, 2015–16, 2017–Mar 2020 and Aug 2021–Aug 2023**.
The newest round was released in 2024–25, so it is about as fresh as public lab data gets.

**"Isn't the number of records low?"** We have **29,951 adults**, each with 29 features, real labs and
doctor-diagnosis labels. That is ~40× the Kaggle diabetes dataset, and every row is a real person, not a
synthetic or duplicated one. For tabular data with ~30 features this is plenty for gradient boosting; the narrow
confidence intervals below (±0.01 for diabetes) show the test set is big enough to measure reliably.

### 2. The honest test: train on the past, test on the newest round
- **Train:** 2013 – March 2020 → **21,798 adults**
- **Test:** August 2021 – August 2023 → **8,153 adults the model never saw**, not even for tuning

A random 80/20 split mixes people from the same years and flatters the model. Testing on a *later* survey round
is how a deployed model is really used, so this is a stricter test (called *temporal validation*).

### 3. The model pipeline (one per disease)
1. **Features (29):** age, sex, BMI, waist, BP, pulse, HbA1c, glucose, lipids, creatinine, uric acid, ALT, blood count,
   smoking, family history, chest-pain questions.
2. **Two candidate models:** *gradient boosting* (HistGradientBoosting: many small decision trees; handles missing
   values natively; captures jumps like "risk rises sharply above HbA1c 6.5") and *logistic regression*
   (simple, interpretable baseline).
3. **Model selection** on a separate calibration split: keep the better one or their average (diabetes, BP and heart
   chose the average; stroke and asthma chose logistic).
4. **Missing-data training:** during training we randomly hide whole groups (all labs, all exam values), so the same
   model works for someone with no report.
5. **Calibration (isotonic regression):** "30%" really means ~30 out of 100 such people have it.
6. **Conformal prediction (α = 0.1):** instead of forcing yes/no, it says "likely", "unlikely" or "**uncertain**",
   with ~90% coverage on similar data.
7. **Explanations:** occlusion, meaning "how much does the risk change if we remove this value?" This is the "driven by HbA1c, age…" list.
8. **Adaptive questions:** picks the question with the highest *expected information gain* (the one that most
   reduces uncertainty), so users answer only what matters.

### 4. The numbers

**Main result: newest survey round (2021–23, 8,153 unseen people)**

| Condition | AUROC (95% CI) | Simple logistic | No lab report | Sensitivity / specificity* | Calibration error |
|---|---|---|---|---|---|
| Diabetes | **0.917** (0.909–0.926) | 0.906 | 0.773 | 78% / 86% | 1.4 pts |
| Heart disease | **0.829** (0.817–0.843) | 0.823 | 0.807 | 55% / 87% | 0.9 pts |
| High BP | **0.813** (0.804–0.822) | 0.808 | 0.800 | 52% / 86% | 4.1 pts |
| Stroke | **0.767** (0.746–0.787) | 0.768 | 0.757 | 30% / 90% | 0.7 pts |
| Asthma | **0.625** (0.606–0.645) | 0.626 | 0.614 | 16% / 93% | 1.1 pts |

\*when the model says "likely" (people marked "uncertain" are not counted as positive).

**Same pipeline, when every question was asked** (trained 2013–16, tested on 5,852 people from 2017–18):
diabetes **0.94**, heart disease **0.89**, high BP **0.83**, stroke **0.82**, asthma **0.77**.

**Why is the newest round lower?** Three reasons, each one checkable:
1. **The 2021–23 round did not ask the family-history or chest-pain questions**, so the test runs *without* them.
   Asthma suffers most because "a parent has asthma" is one of its strongest signals (0.77 → 0.63). The app *does*
   ask these questions, so real use is closer to the second set of numbers.
2. **BP was measured with a different device** (automatic oscillometric instead of a manual cuff, from 2017),
   and fewer people had blood tests in that round (~70% vs ~90%).
3. **Post-COVID population shift.** Health patterns changed, which is exactly what a temporal test is meant to catch.

Showing a drop with a reason is stronger than hiding it: it proves the test is honest.

**How to read AUROC:** pick one random person *with* the disease and one *without*; AUROC is how often the model
gives the sick person the higher risk. 0.5 = coin flip, 0.7–0.8 = fair to good, 0.8–0.9 = very good, above 0.9 = excellent.

**Other checks**
- **Calibration error at most 4.1 points** for every condition, so the percentages can be read at face value.
- **Asian participants** (closest to Indian users): diabetes 0.92, heart disease 0.86, high BP 0.82.
- **Conformal coverage 87–94%** (target 90%). For asthma in the newest round it marks 91% of people "uncertain"
  instead of guessing, which is the right behaviour when key inputs are missing.
- **Honest caveat:** a well-built logistic regression is almost as accurate (within ~0.01). Our gains are
  calibration, "I'm not sure", missing-data handling, explanations and adaptive questions, not raw AUROC.

### 5. Examiner questions on ML, with answers
- **"Why gradient boosting and not deep learning?"** For tabular data with ~30 columns, boosted trees are the
  standard best choice; neural nets need far more data and are harder to explain. We also report a logistic baseline.
- **"Why not just accuracy?"** With 5% stroke prevalence, predicting "no stroke" for everyone is 95% "accurate".
  AUROC, sensitivity/specificity, calibration error and Brier score are the right metrics for imbalanced medical data.
- **"How do you handle class imbalance?"** We don't over-sample (that distorts probabilities); we keep the true
  prevalence and calibrate, so a 5% risk really means 5%.
- **"Any data leakage?"** Splits are by survey round, the test round is never used for training, tuning, calibration or
  conformal thresholds, and the label questions are never inputs.
- **"How are labels defined?"** "Has a doctor ever told you that you have diabetes / high BP / heart disease (CHD,
  angina, heart attack or heart failure) / a stroke / asthma (and still have it)?" Undiagnosed people therefore count as
  negatives, which is a known limit and is why we call it *screening*.
- **"Is US data valid for India?"** Partly. The meaning of HbA1c and BP is the same everywhere, we checked the Asian subgroup, and
  the guideline checker uses Asian BMI cut-offs. Validation on Indian data (LASI, ICMR-INDIAB) is future work.
- **"Did you use synthetic data?"** No. Every training and test row is a real NHANES participant.
- **"Can you reproduce it?"** `python ml/fetch_nhanes.py && python ml/build_dataset.py && python ml/train_risk.py`
  (fixed seed). All results are in `evaluation/risk-models/*.json`.

---

## MedGemma benchmarks
MedGemma 2 (Google's open medical model, E4B, 4-bit) running on an ordinary CPU, scored on standard medical exam
datasets. Every answer is saved for audit in `evaluation/benchmarks/*-trace.jsonl`.

| Benchmark | What it is | n | Accuracy (95% CI) | Naive baseline |
|---|---|---|---|---|
| MedQA | US medical licensing exam (4 options) | 1,273 (full test set) | **65.4%** (62.8–68.0) | 27.7% |
| PubMedQA | Research-paper questions (yes/no/maybe) | 1,000 (all labelled) | **71.5%** (68.6–74.2) | 55.2% |
| MedMCQA | Indian AIIMS / NEET-PG entrance questions (4 options) | 500 | **55.2%** (50.8–59.5) | 32.0% |

**Is MedGemma in the live app? No.** The benchmarks test the model, not our app. MedGemma is wired in as an optional,
self-hosted model (set `MEDGEMMA_URL`; it then writes the doctor brief first). We checked this end to end locally: it wrote the
brief for sample report B in 238 seconds on 4 CPU cores and the fact checker kept all 28 sentences
(`evaluation/medgemma-integration/brief-sample-B.json`). The free Render server has 512 MB of RAM and MedGemma needs about 6 GB,
so the live app uses Google Gemini Flash-Lite with Gemma 4 as fallback.

The naive baseline always picks the most common answer. The point: a small 4-bit model on a CPU, with no GPU,
scores above the ~60% pass mark used to describe US licensing-exam performance.

## Limits (say these out loud in a viva)
- NHANES is US data. Indian validation needs Indian data (LASI, ICMR-INDIAB).
- Labels are "a doctor told you…", so undiagnosed people count as negatives.
- Free-tier LLMs have daily limits (the app falls back to rules); MedGemma needs its own server (~6 GB RAM).
- Not a medical device and not clinically validated.

## Where things are
`cliniq/` backend (FastAPI) · `ml/` training · `frontend/` app (Next.js) · `evaluation/` all results as JSON · `tests/`
Live: https://cliniq-rr4u.onrender.com
