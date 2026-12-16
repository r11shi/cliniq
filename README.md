# ClinIQ · Longitudinal follow-up

ClinIQ gives people with established heart failure, hypertension, diabetes, or a prior stroke a place to record check-ins between visits. Patients share their timeline with an invited clinician. The clinician can compare dated measurements, review the patient's account and add discussion notes visible to the patient.

[Deploy application to Render](https://render.com/deploy?repo=https://github.com/r11shi/cliniq) · [MedGemma evaluation notebook](https://colab.research.google.com/github/r11shi/cliniq/blob/main/MedGemma.ipynb)

## Patient chat

Ask how a saved reading changed, what the clinician said, or what a supported health term means. For example, enter `Log my BP 130/80` to prepare a check-in and confirm the date and readings before saving. Answers link to source check-ins or a published reference. Patients can switch between the chat and check-ins without losing the open conversation. The conversation itself lives in the current page. The timeline and clinician notes persist in the database.

MedGemma selects among bounded tools when configured and enabled by the patient. The browser displays measured values from SQL and predefined educational text attached to the selected reference. A rules route provides the same source-backed tools when the model is unavailable. The supported conditions remain blood pressure, diabetes, heart failure and stroke follow-up. Emergency phrase handling is limited and cannot determine the severity of a patient’s symptoms.

See [INFERENCE.md](INFERENCE.md) for private credential setup, running the same medical benchmark on a Space or local GPU, and the workflow evaluation. Run `python train_topic.py` with `datasets` and `requirements.txt` installed to reproduce the English clarification model. In a grouped 746-train/184-test subset of [MedQuAD](https://huggingface.co/datasets/lavita/MedQuAD), it achieved 94.6% accuracy and 0.735 macro F1. The subset is imbalanced. At the 0.70 threshold it suggested a supported topic on 10 test questions and was correct on 7 of those. It helps present a topic for the patient to choose. The source lookup, patient data and clinical scope stay under the application's control.

## Run and demonstrate

```bash
python -m venv .venv
# Activate the environment for your shell first.
pip install -r requirements-app.txt
python server.py
```

Open http://127.0.0.1:8000. Create a patient account with a demo email and a 12-character or longer password. Save two dated check-ins for one condition. Create the clinician's invitation with `python invite.py reviewer@example.test`, then register that account in a separate browser profile using the code. Share the timeline from the patient account. The clinician can open the patient's record, view the brief and publish a discussion note. Save the next check-in and generate an agenda to see how prior evidence and feedback inform the visit. The brief and clinician review are usable when GPU inference is unavailable.

The interface and fixed agenda questions support English, Hindi and Marathi. Dictation uses the browser's speech recognition where available and may send audio to its provider. Typed notes remain available in every language.

## Architecture decisions

```mermaid
flowchart TD
  P["Patient check-ins"] --> D["SQLite or Postgres"]
  C["Clinician feedback"] --> D
  D --> R["Scoped history retrieval"]
  R --> B["Visit brief and dated comparisons"]
  R --> M["MedGemma 2 agenda"]
  M --> V["Citation validation"]
  V --> B
  H["Trained cohort models"] --> L["Clinician research panel"]
```

| Decision | Rationale |
|---|---|
| Two workspaces | Patients record what changed. Clinicians review shared records and leave feedback that carries forward to the next visit. |
| Structured memory in the database | Retrieve the current check-in plus up to three earlier same-condition entries and recent clinician feedback. Patient control and clinical provenance matter more than storing an opaque chat transcript. |
| Fixed clinical questions and verbatim citations | MedGemma selects which questions to raise, cites a check-in and can quote it. The API rejects unknown source IDs, unsupported actions and invented quotes. The full entry stays available to verify context. |
| Separate outcomes and evidence | Prospective follow-up needs observed outcomes and dates. The app compares actual measurements with date and units. Research models trained on surveys see different labels, measure different things and stay in the research panel. |
| Keep MedGemma 2 frozen | E4B is small enough to try on a shared accelerator. Fine-tuning would need consented and clinician-annotated longitudinal examples in all three languages plus a patient-disjoint evaluation split. |
| FastAPI, SQL and separated inference | The web service carries identity, permissions and records. CPU hosting costs stay low. GPU issues affect only agenda generation. PostgreSQL supports managed persistence, and SQLite makes local development simple. |

## Deployment

1. Create a PostgreSQL database such as Neon and copy its TLS connection string into Render's `DATABASE_URL` secret. Deploy from the Blueprint. Render generates `RECORD_KEY`. Back this key up securely. Losing it makes existing check-in bodies unreadable. Keep it stable across deployments. Use the same settings in the operator environment when issuing clinician invites.
2. The application can run with MedGemma locally. Accept the [Google model terms](https://huggingface.co/google/medgemma-2-E4B-it), install `requirements-med.txt`, authenticate with `hf auth login`, set `MED_LOCAL=1` and start the application in an environment sized for inference. `MED_REVISION` can pin a Hugging Face commit.
3. For an eligible Hugging Face ZeroGPU Space, use Gradio with `space_app.py` as `app_file`. Run `python stage_space.py worker-upload` and upload the contents of that folder. Set a Space secret `HF_TOKEN` with read access to the gated model and a random `MED_KEY` at least 32 characters long. Configure Render's `MED_SPACE` with the Space ID and set `MED_KEY` to the same value. If the Space requires authentication, set `HF_TOKEN` on Render with the appropriate access. The worker checks the shared secret before requesting a GPU. The free allocation is quota-limited and requires account eligibility. Follow [current ZeroGPU hosting rules](https://huggingface.co/docs/hub/spaces-zerogpu).
4. Use Colab for the notebook benchmark. Free Colab has variable GPU availability and restricts using its notebook runtime primarily through a web interface. [Colab FAQ](https://research.google.com/colaboratory/faq.html)

The deployment configurations are provided for a de-identified pilot. The hosted Render, PostgreSQL and ZeroGPU combination requires account setup and has not been smoke-tested here.

## Reproduce the training and evaluation

Install `requirements.txt`. Run `python train.py` for the heart failure models. Run the following for the survey models.

```bash
curl --fail --location https://archive.ics.uci.edu/static/public/891/data.csv --output cdc-data.csv
python train_survey.py cdc-data.csv
```

**Heart failure.** The [UCI cohort](https://archive.ics.uci.edu/dataset/519/heart+failure+clinical+records) contains 299 historical records. The source CSV is distributed under CC BY 4.0 and normalized for line endings. 256 records have an ascertainable 90-day outcome, with 69 deaths by day 90. Of the remainder, 43 were lost to follow-up before day 90 without a recorded event. Time and outcome determine label eligibility and are left out of the input features. Pooled out-of-fold scoring uses five stratified folds, with preprocessing inside each fold. The study assumes information in observed cases generalizes to cases censored early and has no external clinical validation.

| Model | AUROC | Average precision | Brier ↓ |
|---|---:|---:|---:|
| Fold prevalence | .4910 | .2653 | .1969 |
| EF and creatinine logistic | .6718 | .4352 | .1856 |
| Four-feature logistic | .6984 | .5075 | .1736 |
| Gaussian Naive Bayes | .7311 | .4879 | .1823 |

The clinician research panel can calculate the four-feature logistic estimate when every input falls within the observed training ranges. Logistic regression has the best Brier score here. The Bayesian fit treats features as conditionally independent and updates log odds as fields arrive in the reproducible model artifact.

**Hypertension, diabetes and stroke.** Train logistic regression and histogram gradient boosting on the [UCI CDC Diabetes Health Indicators survey](https://archive.ics.uci.edu/dataset/891/cdc%2Bdiabetes%2B). The 253,680 records use a grouped holdout with 200,352 train and 53,328 test. Identical input vectors stay together to reduce duplication leakage. The eight features omit all three target diagnoses. Labels are reported high BP, reported diabetes or prediabetes, and reported previous stroke. This US cross-sectional survey cannot establish incident risk or performance on the intended Indian patient population. The clinician panel shows aggregate study metrics for those three conditions. It provides no individual risk score.

| Held-out target | Gradient boosting AUROC | Average precision | Brier ↓ |
|---|---:|---:|---:|
| Reported high blood pressure | .7639 | .6782 | .1948 |
| Reported diabetes or prediabetes | .7606 | .3260 | .1076 |
| Reported prior stroke | .7275 | .0875 | .0374 |

**MedGemma 2.** Run `python benchmark.py 100 --dataset medmcqa` and `python benchmark.py 100 --dataset medqa` in the model environment. Both use seeded real split samples and report the decoding method, Wilson confidence intervals, invalid counts, per-question timing and model revision. Use zero for the full split. Google reports 63.8% MedMCQA accuracy for E4B using its published setup. ClinIQ's local CPU pilot used the Q4_K_M GGUF build. See the [December 16 evaluation](evaluation/2026-12-16/) for actual sample scores and the live workflow results. [Google model card](https://developers.google.com/health-ai-developer-foundations/medgemma/model-card)

A separate application evaluation needs de-identified check-in sequences reviewed by clinicians. Compare the deterministic brief with the MedGemma agenda for missed evidence, wrong source, negation, usefulness and latency by language. Evidence matching is testable automatically. The clinician usefulness judgement needs human review.

## Data and access model

- Patient accounts control sharing and revocation. Clinician accounts require operator-issued one-time invites. The operator verifies the clinician's identity before issuing an invite.
- The SQL database stores email, roles, session digests, sharing grants and timestamps. Check-in payloads and clinician comments are application-encrypted. Scrypt protects passwords. Sessions use HTTP-only, same-site cookies.
- Patient deletion of a check-in cascades to its clinician notes in the live database. Backups and printouts are governed separately. The demo has no email verification, password reset, clinic SSO, comprehensive access audit or retention automation.
- Inference runs only after explicit consent. Its bounded request includes dates, measurements, notes and feedback. The account email is left out, but identifiers typed inside notes remain part of the text. Use de-identified content with the public GPU worker. A supervised deployment with real health records needs an approved private environment, verified onboarding, incident and access policies, and clinical validation.
- The emergency help panel provides fixed information and interrupts check-ins when users select that they need emergency help. It does not assess urgency or determine safety from text or readings. Sources [NHS stroke symptoms](https://www.nhs.uk/conditions/stroke/symptoms/), [NHS heart attack](https://www.nhs.uk/conditions/heart-attack/), [India emergency services](https://112.gov.in/).

## Browser regression

```bash
pip install playwright
playwright install chromium
python test_app.py
```

The local test uses disposable fixtures. It checks restart persistence, account and clinician isolation, revocation, prior measurement retrieval, output validation, unavailable-model behavior and mobile layout. The fixtures are excluded from training.
