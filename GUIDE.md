# ClinIQ in 5 minutes

## What it is
A **pre-consultation assistant**. Before you see a doctor, you chat with Asha (ClinIQ's assistant) in
English, Hindi or Marathi. You tell her your age and how you feel, optionally upload a lab report,
and answer a few short questions. You get:

1. **Emergency check first.** If anything sounds dangerous (chest pain at rest, stroke signs…) it says "call 112/108" immediately.
2. **What your report says.** Each lab value compared with the official guideline (ADA, ACC/AHA, WHO…).
3. **Your risk for 5 conditions:** diabetes, high blood pressure, heart disease, stroke and asthma, with an honest "not sure" when the data is too thin.
4. **A one-page doctor brief** you can share by QR code, so the doctor gets a clean summary in 30 seconds.

It does **not** diagnose and never suggests medicines. It helps you walk in prepared.

## How it works (simple version)
Think of it as a team where each member only does what they are good at:

| Team member | Job | Why this member |
|---|---|---|
| **Safety rules** (plain code) | Spot emergencies in your words, in all 3 languages | Rules don't hallucinate, so they always run first |
| **Guideline checker** (plain code) | "HbA1c 7.1% is in the diabetes range" | Thresholds come straight from published guidelines |
| **ML risk models** (trained on real CDC data) | The risk numbers | Measured on real people, not guessed by a chatbot |
| **Question picker** | Chooses the next question that reduces uncertainty most | So you answer 4–6 questions, not 40 |
| **LLM** (Gemini/Gemma, MedGemma for briefs) | Understands what you type, explains results in your language | Language is what LLMs are good at |
| **Fact checker** | Deletes any LLM sentence that isn't backed by a numbered fact | So the explanation can't invent numbers, doses or diagnoses |

The key rule: **the LLM never makes up a number.** Every number comes from code or the ML model,
and every sentence it writes must point to a fact (shown as small `F3`-style chips in the app).

## Methodology (what we actually did)
- **Data:** NHANES, the US CDC's national health survey with real lab tests. We used 17,961 adults from the 2013–14, 2015–16 and 2017–18 survey rounds. No synthetic data.
- **Honest test:** trained on the 2013–16 surveys and tested on 2017–18 people the model never saw (a "future" year). This is stricter than a random split.
- **Models:** gradient boosting and logistic regression; on a held-out calibration set we picked whichever was better (or their average) for each condition.
- **Calibrated:** "30% risk" really means about 30 of 100 such people have it (isotonic calibration).
- **Knows when it doesn't know:** conformal prediction labels a result "uncertain" instead of forcing yes/no.
- **Works with missing data:** trained with randomly hidden fields, so it still works if you have no lab report.
- **LLM benchmarks:** MedGemma 2 (the open medical model from Google) tested on standard medical exam datasets with a fixed random sample, confidence intervals, and every answer saved for audit.

## How good is it (in numbers)
**Risk models.** Tested on 5,852 unseen people from the 2017–18 survey.
AUROC = the chance that the model ranks a random person *with* the condition above one *without* it; 0.5 is a coin flip, 1.0 is perfect.

| Condition | AUROC | In plain words | Without a lab report |
|---|---|---|---|
| Diabetes | **0.94** | Excellent | 0.83 |
| Heart disease | **0.89** | Very good | 0.88 |
| High blood pressure | **0.83** | Good | 0.82 |
| Stroke | **0.82** | Good | 0.81 |
| Asthma | **0.77** | Fair | 0.76 |

- Calibration error is 0.5–3.5 percentage points, so the percentages can be taken at face value.
- Its confidence range contains the true answer 88–92% of the time, as designed (target 90%). When it can't commit, it says "uncertain".
- It also works on the Asian participants in the data (diabetes 0.94, hypertension 0.85), which matters for Indian users.
- Honest caveat: a well-built simple logistic model is almost as accurate. Our gains are calibration, "I'm not sure", explanations and adaptive questions, not raw accuracy.

**MedGemma 2 (E4B, 4-bit, on a CPU) on medical exams:** see the table in `README.md` → *MedGemma benchmarks*
(MedQA full test set, PubMedQA all 1,000, MedMCQA 1,000), each with a 95% confidence interval and a baseline.

**App checks:** red-flag, guideline, report-parsing, verifier and full-API tests pass. A full Hindi chat was tested in a real browser on desktop and mobile, against the live Render deployment.

## Limits (say these out loud in a viva)
- NHANES is US data. Indian validation would need Indian data (for example, LASI).
- Labels are "a doctor told you that you have…", so undiagnosed people count as negatives.
- Free-tier LLMs have daily limits, and MedGemma needs its own server (about 6 GB of RAM), so it is optional in the deployed app.
- It is not a medical device and has not been clinically validated.

## Where things are
`cliniq/` backend (FastAPI) · `ml/` training · `frontend/` app (Next.js) · `evaluation/` all results as JSON · `tests/`
Live: https://cliniq-rr4u.onrender.com
