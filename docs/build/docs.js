// Builds the PDF documents in docs/presentation and docs/testing from HTML with Playwright.
// Run: IMG=<folder with resized .jpg screenshots and arch.jpg> node docs/build/docs.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { NAMES } = require("./team");

const IMG = process.env.IMG;
const DOCS = path.join(__dirname, "..");
const src = (n) => "file://" + path.join(IMG, n + ".jpg");
const fig = (n, cap, w = "100%") => `<figure><img src="${src(n)}" style="width:${w}"><figcaption>${cap}</figcaption></figure>`;
const table = (rows, widths) => `<table>${widths ? `<colgroup>${widths.map((w) => `<col style="width:${w}">`).join("")}</colgroup>` : ""}<thead><tr>${rows[0].map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;

const CSS = `
@page { size: A4; margin: 16mm 15mm 16mm; }
* { box-sizing: border-box; }
body { font-family: Calibri, Carlito, Arial, sans-serif; color: #16231d; font-size: 10.5pt; line-height: 1.45; margin: 0; }
h1, h2, h3 { font-family: Cambria, Caladea, Georgia, serif; color: #0B2A1F; line-height: 1.2; }
h1 { font-size: 26pt; margin: 0 0 6px; }
h2 { font-size: 17pt; margin: 22px 0 8px; color: #0F7A55; page-break-after: avoid; }
h3 { font-size: 12.5pt; margin: 14px 0 5px; page-break-after: avoid; }
p { margin: 0 0 7px; }
ul { margin: 0 0 8px; padding-left: 18px; } li { margin-bottom: 3px; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9.5pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th { background: #0F7A55; color: #fff; text-align: left; padding: 5px 7px; font-weight: bold; }
td { padding: 5px 7px; border-bottom: 1px solid #dfe9e3; vertical-align: top; }
tbody tr:nth-child(even) td { background: #f3f8f5; }
figure { margin: 8px 0 14px; page-break-inside: avoid; text-align: center; }
figure img { border: 1px solid #d5e3db; border-radius: 8px; }
figcaption { font-size: 9pt; color: #5b6b63; margin-top: 4px; }
.cover { height: 255mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; }
.cover .top { margin-top: 30mm; }
.brand { font-family: Cambria, Caladea, Georgia, serif; font-size: 40pt; color: #0F7A55; font-weight: bold; }
.sub { font-size: 14pt; color: #5b6b63; margin-top: 6px; }
.box { background: #eef6f1; border-radius: 10px; padding: 10px 14px; margin: 8px 0 12px; page-break-inside: avoid; }
.warn { background: #fdf2d8; }
.who { display: inline-block; background: #0F7A55; color: #fff; border-radius: 99px; padding: 2px 10px; font-size: 9.5pt; font-weight: bold; margin-bottom: 4px; }
.part { page-break-before: always; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.muted { color: #5b6b63; }
.small { font-size: 9pt; }
code { font-family: Consolas, "DejaVu Sans Mono", monospace; font-size: 9pt; background: #eef3f0; padding: 0 3px; border-radius: 3px; }
.toc li { margin-bottom: 2px; }
`;
const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>${CSS}</style></head><body>${body}</body></html>`;
const cover = (title, sub, extra = "") => `<div class="cover"><div class="top"><div class="brand">ClinIQ</div><h1 style="margin-top:14px">${title}</h1><div class="sub">${sub}</div>${extra}</div>
<div class="muted small">Team: ${NAMES.join(" · ")}<br>Live app: https://cliniq-rr4u.onrender.com · Code: github.com/r11shi/cliniq<br>December 2026</div></div>`;

const PARTS = [
  { title: "Introduction and demo", time: "5 min", slides: "1–5",
    topics: ["The problem: lab reports people can't read; chronic disease found late", "What ClinIQ does (6 capabilities)", "Live demo: upload sample report B, answer questions, results, care card, record", "Safety: emergency detection in Hindi"],
    open: "\u201cMost people get blood reports they can't read. ClinIQ reads the report, explains it in your language, screens your risk and tells you which doctor to see.\u201d",
    hand: `\u201cThat's what the user sees. ${NAMES[1]} will show what happens behind it.\u201d`,
    qa: [["Is this a diagnosis app?", "No. It is screening and decision support: it explains values against published guidelines, estimates risk and recommends seeing a doctor. It never prescribes."],
      ["Who is it for?", "People with a new lab report or a chronic-disease concern, community health workers, and doctors who receive the shared summary."],
      ["What if the AI is down?", "Emergency rules, report reading, risk models and the rule-written summary all work without any AI."]],
    prep: ["Open the live site 2 minutes before (the free server sleeps and takes ~1 minute to wake)", "Keep docs/testing/sample-report-B on the desktop", "If the network fails, present the screenshots on slides 4–5"] },
  { title: "System design", time: "5 min", slides: "6–10",
    topics: ["Architecture diagram, left to right", "Why each job goes to rules, ML or an LLM", "Fact checker: \u201cthe AI never invents a number\u201d", "Doctor brief, accounts, privacy, free deployment"],
    open: "\u201cThe rule we followed: language models handle language, trained models handle numbers, and fixed rules handle emergencies.\u201d",
    hand: `\u201cThe risk numbers come from our ML models. ${NAMES[2]} will explain how we built and tested them.\u201d`,
    qa: [["Which LLM does the live app use?", "Google's Gemini Flash-Lite, with Gemma 4 as fallback (both free tier). Groq, OpenRouter and a self-hosted MedGemma can be added by setting environment variables."],
      ["How do you stop hallucinations?", "The LLM only sees numbered facts produced by code and must cite them. A verifier deletes any sentence without a valid citation, with a number not in its cited fact, with a medicine dose or with a definitive diagnosis."],
      ["Where is the data stored?", "In SQLite (or Postgres), encrypted at rest, expiring after 30 days. Passwords are PBKDF2 hashes; sessions use signed tokens."],
      ["Why not one big chatbot?", "A chatbot can't give a measured accuracy and can invent numbers. Splitting the work makes each part testable."]],
    prep: ["Be ready to point at the F-chips on slide 9", "Know the request flow in section 3 of the project report"] },
  { title: "Machine learning", time: "6 min", slides: "11–16",
    topics: ["Data: NHANES 2013–2023, 29,951 adults, why not Kaggle/Indian surveys", "Temporal validation: train 2013–2020, test 2021–23", "Eight-step pipeline: boosting + logistic, calibration, conformal, information gain", "Results and why the newest round is lower"],
    open: "\u201cEvery risk number in the app comes from a model tested on 8,153 real people it had never seen.\u201d",
    hand: `\u201c${NAMES[3]} will cover the language-model benchmarks, testing and our limits.\u201d`,
    qa: [["Why such an old dataset?", "It isn't old: the newest round is Aug 2021–Aug 2023, released in 2024–25. We use four rounds, 2013–2023."],
      ["Only 30,000 records?", "Each is a real person with lab tests, exam and questionnaire: about 40\u00d7 the Kaggle diabetes dataset. For ~30 tabular features this is enough, and the confidence intervals are narrow (\u00b10.01 for diabetes)."],
      ["Why not accuracy?", "With 5% stroke prevalence, \u201cno stroke\u201d for everyone is 95% accurate. AUROC, sensitivity/specificity and calibration are the right metrics."],
      ["Why is asthma only 0.63?", "The 2021–23 survey didn't ask about family history, asthma's strongest signal. With it (2017–18 test) asthma is 0.77. The app does ask it."],
      ["Is a simple model just as good?", "Almost (within ~0.01). Our gain is calibration, saying \u201cuncertain\u201d, handling missing data, explanations and fewer questions."]],
    prep: ["Read GUIDE.md section \u201cThe ML, explained\u201d", "Know three numbers: 29,951 adults; diabetes 0.92; 8,153 test people"] },
  { title: "Evaluation and wrap-up", time: "4 min", slides: "17–21",
    topics: ["MedGemma benchmarks and what they mean", "How we tested: automated tests, sample reports, real browser, 3 languages", "Limits and next steps", "Thank you and questions"],
    open: "\u201cWe also asked: could a small open medical model, running on an ordinary computer, do this job instead of paid APIs?\u201d",
    hand: "\u201cThank you. We're happy to take questions.\u201d",
    qa: [["Is MedGemma used in the live app?", "No. It is integrated as an optional, self-hosted provider (first choice for the doctor brief when a server is connected), but the free server has 512 MB of RAM and MedGemma needs about 6 GB. The live app uses Gemini and Gemma 4."],
      ["So what do the benchmark scores show?", "They measure the model, not our app: a 4-bit model on a CPU scores 65% on the US licensing exam set, so a self-hosted, private deployment is realistic. On our 4-core test machine it writes a doctor brief in about 4 minutes, which is why it's not the default."],
      ["How was it scored?", "The model's probability for each answer option after a fixed prompt; the highest one is its answer. No answer parsing, every answer saved."],
      ["Is it clinically validated?", "No. That needs Indian data and a clinical pilot; it is our main next step."]],
    prep: ["Read section 6 of the project report (MedGemma)", "Know: MedQA 65.4%, PubMedQA 71.5%, MedMCQA 55.2%"] },
];

// ---------------- Presentation plan ----------------
function plan() {
  let b = cover("Presentation plan", "Who presents what, in what order, and what to say", `<div class="box" style="margin-top:20px">Total: about 20 minutes plus questions · 21 slides in <b>ClinIQ-Presentation.pptx</b> · speaker notes on every slide name the presenter.</div>`);
  b += `<h2 style="margin-top:0">Running order</h2>` + table([["#", "Presenter", "Part", "Slides", "Time"], ...PARTS.map((p, i) => [i + 1, NAMES[i], p.title, p.slides, p.time])], ["6%", "20%", "40%", "16%", "18%"]);
  b += `<div class="box"><b>Before the talk:</b> open the live site 2 minutes early (the free server sleeps), keep sample report B ready, and test the projector with the deck. If the internet fails, every demo step is already on the slides as a screenshot.</div>`;
  PARTS.forEach((p, i) => {
    b += `<div class="part"><span class="who">Part ${i + 1} · ${NAMES[i]}</span><h2 style="margin-top:4px">${p.title}</h2><p class="muted">Slides ${p.slides} · ${p.time}</p>`;
    b += `<h3>Cover these points</h3>${ul(p.topics)}`;
    b += `<h3>Opening line</h3><p>${p.open}</p><h3>Hand-over line</h3><p>${p.hand}</p>`;
    b += `<h3>Questions you should be ready for</h3>` + table([["Question", "Short answer"], ...p.qa], ["30%", "70%"]);
    b += `<h3>Prepare</h3>${ul(p.prep)}</div>`;
  });
  b += `<div class="part"><h2>Questions anyone may get</h2>` + table([["Question", "Answer"],
    ["Is it a good project? What is new?", "It combines four things most student projects don't: real national lab data with a temporal test, calibrated risk with an honest \u201cuncertain\u201d, an LLM that is not allowed to invent numbers, and emergency rules in three Indian languages, deployed and usable."],
    ["What did you build yourselves vs use?", "Built: the data pipeline, the five risk models and their evaluation, the question picker, the guideline, care and red-flag engines, the fact checker, the backend, the app, the benchmarks. Used: Gemini/Gemma APIs for language, MedGemma weights for the benchmark, open-source libraries."],
    ["Why India-specific?", "Hindi and Marathi, Asian BMI cut-offs, 112/108, Indian report units (lakhs/cumm), and the Asian-participant check."],
    ["What would you do with more time?", "Validate on Indian data (LASI, ICMR-INDIAB), pilot with a clinic, and run MedGemma on a small GPU server."]], ["30%", "70%"]) + `</div>`;
  return page("ClinIQ presentation plan", b);
}

// ---------------- Project report ----------------
function report() {
  let b = cover("Project report", "Lab-report interpretation, chronic-disease risk screening and a personal health record, in English, Hindi and Marathi",
    `<div class="box" style="margin-top:20px"><b>Contents</b><ol class="toc"><li>Overview and team split</li><li>Part 1 · Product and user journey (${NAMES[0]})</li><li>Part 2 · System design and backend flow (${NAMES[1]})</li><li>Part 3 · Machine learning methodology and results (${NAMES[2]})</li><li>Part 4 · MedGemma, testing, limits (${NAMES[3]})</li><li>Appendix · Code map, running it, glossary</li></ol></div>`);

  b += `<h2 style="margin-top:0">1. Overview</h2>
<p><b>Problem.</b> Most people in India receive blood reports (HbA1c, sugar, cholesterol, kidney tests, blood count) that they cannot interpret, usually in English. Chronic diseases such as diabetes and hypertension stay unnoticed for years, and generic chatbots either invent numbers or ignore the report.</p>
<p><b>Solution.</b> ClinIQ is a web app where the user chats with an assistant, <b>Sakhi</b>, in English, Hindi or Marathi. It reads the lab report, explains each value against published guidelines, screens risk for five chronic diseases (diabetes, high blood pressure, heart disease, stroke, asthma) with machine-learning models tested on real data, recommends a care level and a specialist, keeps a health record, and creates a one-page summary for a doctor, shared by QR code.</p>
<p><b>Positioning.</b> Screening and clinical decision support, not a final diagnosis. It never prescribes. Emergencies are handled by fixed rules first.</p>
<h3>Key numbers</h3>` + table([["Item", "Value"], ["Training data", "29,951 real adults, CDC NHANES 2013–2023"], ["Strict test", "8,153 adults from Aug 2021–Aug 2023, never seen in training"],
    ["Diabetes screening AUROC", "0.917 (95% CI 0.909–0.926); 0.939 when all questions were asked (2017–18 test)"], ["MedGemma 2 (4-bit, CPU)", "MedQA 65.4% · PubMedQA 71.5% · MedMCQA 55.2%"],
    ["Languages", "English, Hindi, Marathi"], ["Deployment", "Free Render web service, one Docker image"]], ["35%", "65%"]) +
  `<h3>Team split</h3>` + table([["Part", "Member", "Covers"], ...PARTS.map((p, i) => [i + 1, NAMES[i], p.topics.join("; ")])], ["7%", "20%", "73%"]);

  // Part 1
  b += `<div class="part"><span class="who">Part 1 · ${NAMES[0]}</span><h2 style="margin-top:4px">2. Product and user journey</h2>
<p>The app has one main screen, a chat with Sakhi, plus a health record, a guide and a page for doctors. A check-up follows five steps shown by the progress bar under Sakhi's name: about you → report → questions → results → doctor summary.</p>
${fig("01-landing", "Figure 1 · Landing page")}
<div class="grid2">${fig("02-chat-welcome", "Figure 2 · Chat start: upload or type")}${fig("03-profile", "Figure 3 · Basics: age, sex, height, weight and an emergency checklist")}</div>
<h3>Step 1 · Report reading</h3><p>The user uploads a PDF or photo. A PDF is read by a deterministic parser (no AI): it finds each test by name, converts units (mmol/L, mmol/mol, µmol/L, g/L, lakhs/cumm) and checks the value is plausible. Photos are read by a vision model, then go through the same parser. The user confirms or corrects the values before they are used.</p>
${fig("04-report-values", "Figure 4 · Values read from sample report B; the user confirms them", "88%")}
<h3>Step 2 · Adaptive questions</h3><p>Instead of a fixed questionnaire, Sakhi asks the question that most reduces the uncertainty of the five risk estimates (expected information gain). Most users answer 4–6 questions; each has \u201cNot sure\u201d.</p>
${fig("05-adaptive-question", "Figure 5 · One question at a time, chosen by information gain", "88%")}
<h3>Step 3 · Results and next step</h3><p>The results card shows the care level (emergency, urgent, see a doctor soon, recheck, routine) with specialists and a \u201cnear me\u201d map link, the report findings with their guideline source, and calibrated risk bars.</p>
${fig("06-results-care", "Figure 6 · Care level, specialists and report findings", "88%")}
${fig("07-explanation", "Figure 7 · Plain-language explanation; each sentence cites numbered facts (F-chips)", "88%")}
<h3>Step 4 · Health record and sharing</h3><p>Signed-in users keep every check-up and see values over time on any device. A doctor summary can be shared by QR.</p>
${fig("11-health-record", "Figure 8 · Health record", "88%")}
<h3>Safety and languages</h3><p>Emergency phrases are matched by fixed patterns in English, Hindi and Marathi (including romanised forms) on every message. The alert appears immediately, stays pinned at the top of the chat, and offers 112 and 108 buttons.</p>
${fig("14-emergency-hindi", "Figure 9 · \u201cमेरे सीने में दर्द हो रहा है और बहुत पसीना आ रहा है\u201d triggers the emergency alert", "88%")}
<div class="grid2">${fig("15-mobile-landing", "Figure 10 · Phone: landing", "62%")}${fig("16-mobile-chat", "Figure 11 · Phone: chat", "62%")}</div></div>`;

  // Part 2
  b += `<div class="part"><span class="who">Part 2 · ${NAMES[1]}</span><h2 style="margin-top:4px">3. System design and backend flow</h2>
<p><b>Principle:</b> each job goes to the component that is reliable at it. Language models handle language, trained models handle risk numbers, and fixed rules handle emergencies, guideline thresholds and severity.</p>
${fig("arch", "Figure 12 · Architecture. Green outline = rules, dark green = ML, amber = LLM")}
<h3>Technology</h3>` + table([["Layer", "Technology"], ["Frontend", "Next.js 16 (React), exported as static files; Plus Jakarta Sans + Fraunces; works on phone and desktop"],
    ["Backend", "Python FastAPI, one process that also serves the frontend"], ["ML", "scikit-learn: HistGradientBoosting, logistic regression, isotonic calibration; conformal prediction written by us"],
    ["LLMs", "OpenAI-compatible router: Gemini Flash-Lite and Gemma 4 (live); Groq, OpenRouter, self-hosted MedGemma (optional)"],
    ["Storage", "SQLite (or Postgres via DATABASE_URL), check-ups encrypted at rest, 30-day expiry"], ["Deployment", "Dockerfile built by Render's free web service on every push"]], ["20%", "80%"]) +
  `<h3 style="page-break-before:always">What happens on each request</h3>` + table([["User action", "API call", "What the backend does"],
    ["Opens chat", "<code>POST /api/sessions</code>", "Creates an encrypted check-up record (session) with a random id"],
    ["Types a message", "<code>POST /sessions/{id}/message</code>", "1) Red-flag rules scan the text (no AI). 2) An LLM extracts symptoms and any values into JSON. 3) Values are validated (units, plausible ranges). If no LLM answers, the text is still scanned by the report parser"],
    ["Enters age, sex, height, weight", "<code>POST /sessions/{id}/profile</code>", "Stores them; BMI is computed"],
    ["Uploads a report", "<code>POST /sessions/{id}/report</code>", "PDF: text extraction + parser. Photo: vision model, then parser. Returns values with the exact line they came from"],
    ["Confirms values", "<code>POST /sessions/{id}/report/confirm</code>", "Saves confirmed values; runs guidelines, risk models, care engine; picks the next question"],
    ["Answers a question", "<code>POST /sessions/{id}/answer</code>", "Updates risk; asks the next highest-information question until uncertainty is low or questions run out"],
    ["Sees results", "<code>POST /sessions/{id}/summary</code>", "Builds numbered facts; LLM writes the explanation in the user's language; fact checker keeps only grounded sentences. Falls back to a rule-written summary"],
    ["Asks a follow-up", "<code>POST /sessions/{id}/ask</code>", "Red flags re-checked; LLM answers from the facts; verified"],
    ["Doctor summary", "<code>POST /sessions/{id}/brief</code> + <code>/share</code>", "SOAP-format brief from the facts (MedGemma first if connected, else Gemini/Gemma); share creates a signed link shown as a QR"],
    ["Signs in", "<code>/api/auth/*</code>, <code>/sessions/{id}/claim</code>", "PBKDF2 password check; signed token; guest check-ups move into the account"],
    ["Opens record", "<code>GET /api/me/sessions</code>, <code>POST /api/records</code>", "Lists the user's check-ups with key values and care level"]], ["20%", "27%", "53%"]) +
  `<h3>The LLM router</h3><p>All language-model calls go through one router that speaks the OpenAI chat format. It tries models in order for each task, skips a model that is cooling down after an error or has reached its daily cap, and records which model wrote each reply. In the live deployment the chain is Gemini 3.5/3.1 Flash-Lite → Gemma 4 (Google AI Studio free tier). Groq, OpenRouter and MedGemma are added only when their environment variables are set.</p>
<h3>Fact checker (grounding verifier)</h3><p>Code turns every value, finding and risk estimate into a numbered fact (F1, F2, …). The LLM must cite facts after each sentence. The verifier drops any sentence that has no citation, contains a number not present in its cited facts, mentions a medicine dose, states a definitive diagnosis, or contains garbled script. If nothing survives, the rule-written summary is used.</p>
<div class="grid2">${fig("10-doctor-brief", "Figure 13 · Doctor brief: values marked patient or report")}${fig("09-share-qr", "Figure 14 · Share by QR")}</div>
<h3>Accounts and privacy</h3>${ul(["Guests can complete a check-up; an account only adds sync across devices", "Passwords: PBKDF2-SHA256 with salt; sessions: HMAC-signed tokens (30 days)", "Check-ups encrypted at rest with a server key and deleted after 30 days or on request", "Only de-identified facts are sent to model APIs"])}</div>`;

  // Part 3
  b += `<div class="part"><span class="who">Part 3 · ${NAMES[2]}</span><h2 style="margin-top:4px">4. Machine learning methodology</h2>
<h3>4.1 Data</h3><p><b>NHANES</b> (National Health and Nutrition Examination Survey, US CDC) is a national survey in which each person answers a questionnaire, is measured by trained staff and gives blood. It is free, public and widely used in research. We use the four newest rounds.</p>` +
  table([["Round", "Adults", "Use"], ["2013–2014", "≈ 6,100", "Train"], ["2015–2016", "≈ 6,000", "Train"], ["2017–March 2020", "≈ 9,700", "Train"], ["Aug 2021–Aug 2023", "8,153", "Test only"], ["Total", "29,951", ""]], ["40%", "30%", "30%"]) +
  `<p><b>Why not other datasets?</b> Kaggle's Pima diabetes data has 768 women from one community (1988) and UCI heart data has 303 people (1988). India's NFHS-5 measures only finger-prick glucose and BP, with no HbA1c or lipids, and LASI needs a data-access application. NHANES is the only free source with the same lab panel a patient's report contains.</p>
<p><b>Features (29):</b> age, sex, BMI, waist, BP, pulse, HbA1c, glucose, triglycerides, total and HDL cholesterol, creatinine, uric acid, ALT, haemoglobin, white cells, eosinophils, platelets, smoking, family history (diabetes, heart, asthma), chest-pain and breathlessness questions. <b>Labels:</b> \u201cHas a doctor ever told you that you have …\u201d for each disease (asthma: and still have it).</p>
<h3>4.2 Temporal validation</h3><p>Instead of a random split, we train on 2013–March 2020 (21,798 adults) and test on August 2021–August 2023 (8,153 adults). The test round is never used for training, model choice, calibration or conformal thresholds. This mimics using the model in a later year.</p>
<h3>4.3 Pipeline (one model per disease)</h3>` + table([["Step", "What", "Why"],
    ["1. Candidates", "HistGradientBoosting and logistic regression", "Boosted trees are the standard for tabular data and handle missing values; logistic is the interpretable baseline"],
    ["2. Selection", "On a held-out calibration split: the better model or their average", "Avoids picking on the test set"],
    ["3. Missing-data training", "Randomly hide whole feature groups (all labs, all exam values) during training", "The same model works for a user with no report"],
    ["4. Calibration", "Isotonic regression", "\u201c30%\u201d really means about 30 of 100 such people have it"],
    ["5. Conformal prediction", "Class-conditional, α = 0.1", "Outputs likely / unlikely / uncertain with ~90% coverage"],
    ["6. Explanations", "Occlusion: change in risk when a value is removed", "Shows what drives each estimate"],
    ["7. Question selection", "Expected reduction in total entropy of the five estimates, using answer models trained on how NHANES participants answered", "Asks the most useful question next"]], ["18%", "40%", "42%"]) +
  `<h3>4.4 Results (test: 2021–23, 8,153 unseen adults)</h3>` + table([["Condition", "AUROC (95% CI)", "Logistic baseline", "No lab report", "Sens / spec when \u201clikely\u201d", "Calibration error", "2017–18 test"],
    ["Diabetes", "0.917 (0.909–0.926)", "0.906", "0.773", "78% / 86%", "1.4 pts", "0.939"], ["Heart disease", "0.829 (0.817–0.843)", "0.823", "0.807", "55% / 87%", "0.9 pts", "0.894"],
    ["High BP", "0.813 (0.804–0.822)", "0.808", "0.800", "52% / 86%", "4.1 pts", "0.832"], ["Stroke", "0.767 (0.746–0.787)", "0.768", "0.757", "30% / 90%", "0.7 pts", "0.815"],
    ["Asthma", "0.625 (0.606–0.645)", "0.626", "0.614", "16% / 93%", "1.1 pts", "0.772"]]) +
  `<p class="small muted">AUROC: the chance that a random person with the disease gets a higher risk than one without (0.5 = coin flip, 1.0 = perfect). The last column is the same pipeline trained on 2013–16 and tested on 2017–18, when every question was asked.</p>
<h3>4.5 Why the newest round scores lower</h3>${ul(["The 2021–23 survey did not ask the family-history or chest-pain questions, so the test runs without them. Asthma depends most on family history (0.77 → 0.63). The app does ask these questions.",
    "BP was measured with an automatic device from 2017 instead of a manual cuff, and fewer participants gave blood (~70% vs ~90%).", "Population change after COVID-19: exactly what a temporal test is meant to reveal."])}
<h3>4.6 Other checks</h3>${ul(["Asian participants: diabetes 0.92, heart disease 0.86, high BP 0.82", "Conformal coverage 87–94% (target 90%); for asthma it marks 91% of people \u201cuncertain\u201d instead of guessing", "Honest caveat: a good logistic regression is within ~0.01 AUROC; the value added is calibration, uncertainty, missing-data handling, explanations and fewer questions"])}
<div class="grid2">${fig("12b-guide-data", "Figure 15 · Data summary in the app's guide")}${fig("12-guide-accuracy", "Figure 16 · Accuracy as shown in the app")}</div>
<p class="small muted">Reproduce: <code>python ml/fetch_nhanes.py && python ml/build_dataset.py && python ml/train_risk.py</code> (fixed seed). Full results: <code>evaluation/risk-models/*.json</code>.</p></div>`;

  // Part 4
  b += `<div class="part"><span class="who">Part 4 · ${NAMES[3]}</span><h2 style="margin-top:4px">5. MedGemma: what we did and where it fits</h2>
<div class="box warn"><b>In one line:</b> MedGemma is <b>not</b> running in the free live app. We benchmarked it on our own machine, and the app can use it as an optional, self-hosted model. The live app's language model is Google Gemini (with Gemma 4 as fallback).</div>
<p><b>Why we tested it.</b> Paid or rate-limited APIs are a weak point for a health app. MedGemma 2 is Google's open medical model; the E4B version, quantised to 4 bits, fits in about 6 GB of RAM and runs without a GPU. We wanted to know whether such a model is accurate enough to self-host, for privacy and cost.</p>
<p><b>How we ran it.</b> The model file (Q4_K_M GGUF) was served by the llama.cpp server on 4 CPU threads, inside a Docker container on our development machine. For each exam question, the chat template was applied and the assistant's answer was started with <code>The answer is "</code>; the option with the highest next-token probability is the model's answer. This removes answer parsing and gives zero invalid answers. Every question, option and probability is saved in <code>evaluation/benchmarks/*-trace.jsonl</code>.</p>` +
  table([["Benchmark", "What it is", "n", "Accuracy (95% CI)", "Always-most-common baseline"], ["MedQA", "US medical licensing exam, 4 options", "1,273 (full test set)", "65.4% (62.8–68.0)", "27.7%"],
    ["PubMedQA", "Questions on research abstracts: yes/no/maybe", "1,000 (all labelled)", "71.5% (68.6–74.2)", "55.2%"], ["MedMCQA", "Indian AIIMS/NEET-PG entrance questions, 4 options", "500 (seeded sample)", "55.2% (50.8–59.5)", "32.0%"]], ["14%", "33%", "17%", "18%", "18%"]) +
  `<p><b>How it connects to the app.</b> The LLM router has a <code>medgemma</code> provider. Setting <code>MEDGEMMA_URL</code> to a llama.cpp (or any OpenAI-compatible) server makes MedGemma the first choice for the doctor brief and a fallback for other tasks. We checked this end to end: with the app running locally and only MedGemma connected, it wrote the doctor brief for sample report B in 238 seconds (about 6 tokens per second on 4 CPU cores), and the fact checker kept all 28 sentences (evaluation/medgemma-integration/brief-sample-B.json). That is why the free deployment (512 MB RAM, shared CPU) uses Gemini; a small GPU server would bring it to seconds.</p>
<h2>6. Testing</h2>` + table([["Type", "What", "Result"], ["Automated (pytest)", "12 tests: multilingual red flags, value-based flags, guideline rules, report units and exclusions, verifier, risk and questions, full API flow without an LLM, care levels, no-AI answers, model daily caps, accounts and ownership, shared brief", "All pass"],
    ["Sample reports", "4 fictional PDFs (docs/testing): healthy, diabetes range, kidney + anaemia, SI units", "All values read correctly, units converted"],
    ["Browser (Playwright)", "Sign-up → report → questions → results → summary → brief → share → record on the live site; phone at 390 px", "Passed, no console errors, no horizontal scroll"],
    ["Languages", "Emergency phrases in English, Hindi, Marathi", "Detected; alert shown"]], ["18%", "57%", "25%"]) +
  `<p>The step-by-step test cases with expected results are in <b>ClinIQ-Test-Guide.pdf</b>.</p>
<h2>7. Limits and future work</h2><div class="grid2"><div class="box"><b>Limits</b>${ul(["US survey data; no Indian clinical validation yet", "Labels are \u201ca doctor told you\u201d: undiagnosed people count as healthy", "Free AI tiers have daily limits (rules take over)", "MedGemma too slow on the free CPU server", "Not a medical device"])}</div>
<div class="box"><b>Next steps</b>${ul(["Validate on Indian data (LASI, ICMR-INDIAB)", "Clinic and health-worker pilot", "MedGemma on a small GPU server", "Native-speaker review of Hindi and Marathi safety text", "More report formats and languages"])}</div></div></div>`;

  // Appendix
  b += `<div class="part"><h2 style="margin-top:0">Appendix</h2><h3>Code map</h3>` + table([["Path", "Contents"], ["cliniq/main.py", "FastAPI app: all API endpoints, sessions, auth, sharing"], ["cliniq/redflags.py", "Emergency and urgent rules (EN/HI/MR)"],
    ["cliniq/guidelines.py", "Guideline thresholds and findings"], ["cliniq/reports.py", "Report parser, unit conversion, vision fallback"], ["cliniq/risk.py, blend.py, features.py", "Risk model loading, assessment, information gain, features"],
    ["cliniq/care.py", "Care level and specialists"], ["cliniq/agent.py, verifier.py", "Fact building, LLM prompts, grounding verifier, rule-based fallbacks"], ["cliniq/llm/router.py", "Model router, daily caps, MedGemma provider"],
    ["ml/", "NHANES download, dataset build, training and evaluation"], ["evaluation/", "All results as JSON, benchmark traces"], ["frontend/", "Next.js app"], ["tests/", "Automated tests"], ["docs/", "These documents, sample reports and their build scripts"]], ["32%", "68%"]) +
  `<h3>Run it locally</h3><p><code>pip install -r requirements.txt</code> · <code>(cd frontend && npm ci && npx next build)</code> · <code>GEMINI_API_KEY=… uvicorn cliniq.main:app</code> · tests: <code>python -m pytest tests</code></p>
<h3>Glossary</h3>` + table([["Term", "Meaning"], ["AUROC", "How well a model ranks people with a disease above people without (0.5 random, 1.0 perfect)"], ["Calibration", "Whether predicted percentages match observed rates"],
    ["Conformal prediction", "A method that returns a set of possible answers with a coverage guarantee; two answers = \u201cuncertain\u201d"], ["Information gain", "Expected reduction in uncertainty from asking a question"],
    ["Temporal validation", "Testing on data from a later time than the training data"], ["SOAP", "Subjective, Objective, Assessment, Plan: standard clinical note format"], ["LLM", "Large language model (Gemini, Gemma, MedGemma)"], ["Quantised (4-bit)", "Model weights stored with fewer bits so it fits in less memory"]], ["25%", "75%"]) + `</div>`;
  return page("ClinIQ project report", b);
}

// ---------------- Test guide ----------------
function testGuide() {
  let b = cover("Test guide", "Sample reports and step-by-step test cases with expected results",
    `<div class="box" style="margin-top:20px">Use with the four fictional sample reports in <b>docs/testing/</b>. They are marked \u201cfor software testing only\u201d and contain no real patient data.</div>`);
  b += `<h2 style="margin-top:0">Setup</h2>${ul(["Live: https://cliniq-rr4u.onrender.com (first load after idle can take about a minute)", "Local: see the project README; without an AI key, test cases marked * still work (rule-based fallbacks)", "Use a desktop browser and a phone (or browser phone mode, 390 px wide)"])}
<h2>Sample reports and what the app should read</h2>` + table([["File", "Profile", "Values the app must read", "Expected result (with age/sex below)"],
    ["sample-report-A-healthy.pdf", "28-year-old woman, BMI 22", "HbA1c 5.2 · FBS 88 · chol 168 · HDL 58 · TG 92 · creat 0.78 · uric 4.1 · ALT 18 · Hb 13.2 · WBC 6.8 · eos 3 · platelets 260 · BP 112/74", "Findings all normal · care level <b>routine</b>"],
    ["sample-report-B-diabetes-cholesterol.pdf", "52-year-old man, 170 cm, 82 kg", "HbA1c 7.6 · FBS 148 · chol 232 · HDL 36 · TG 248 · creat 1.02 · uric 6.8 · ALT 46 · Hb 14.6 · WBC 8.2 · eos 4 · platelets 240 · BP 148/94", "HbA1c and glucose in diabetes range, stage 2 BP, lipids abnormal · <b>book a doctor visit</b> · physician, diabetologist, cardiologist"],
    ["sample-report-C-kidney-anaemia.pdf", "64-year-old man, BMI ~25.5", "HbA1c 6.1 · FBS 112 · chol 198 · HDL 40 · TG 170 · creat 1.7 · uric 8.4 · ALT 30 · Hb 11.2 · WBC 9.6 · eos 5 · platelets 190 · BP 158/96", "Prediabetes range, stage 2 BP, anaemia flagged · <b>book a doctor visit</b>"],
    ["sample-report-D-SI-units.pdf", "45-year-old woman", "HbA1c 58 mmol/mol → 7.5% · glucose 7.8 mmol/L → 141 · chol 5.9 → 228 · HDL 1.0 → 39 · TG 2.3 → 204 · creat 97 µmol/L → 1.10 · uric 420 µmol/L → 7.1 · Hb 135 g/L → 13.5 · WBC 7.2 · platelets 310 · BP 134/86", "Units converted correctly · diabetes range · <b>book a doctor visit</b>"]], ["22%", "15%", "38%", "25%"]);
  const T = [
    ["R1*", "Report", "New check-up → enter basics for report B → upload sample-report-B", "14 values listed with units (table above); \u201cYes, correct\u201d button"],
    ["R2*", "Report", "Change one value in the list (e.g. HbA1c 7.6 → 8.0), confirm", "Results use the edited value"],
    ["R3*", "Report", "Upload sample-report-D", "SI values converted (HbA1c 7.5%, glucose 141 mg/dL, creatinine 1.10)"],
    ["R4", "Report", "Upload a clear phone photo of report B", "Values read by the vision model, then the same confirm step"],
    ["R5*", "Report", "Upload a .docx or random image with no lab values", "Friendly message asking for a PDF/photo of a lab report; no crash"],
    ["Q1*", "Questions", "After the report, answer the questions shown", "4–6 questions, one at a time, each with Yes / No / Not sure; then results"],
    ["Q2*", "No report", "Skip the report, answer questions only", "Results still shown, based on the answers and basics"],
    ["C1*", "Care", "Finish with report A / B", "A: routine. B: book a doctor visit with physician, diabetologist, cardiologist chips; each opens a Maps \u201cnear me\u201d search"],
    ["E1*", "Emergency EN", "Type: I have chest pain and I am sweating", "Red emergency card pinned at top with 112 and 108 buttons"],
    ["E2*", "Emergency HI", "Switch to हि, type: मेरे सीने में दर्द हो रहा है और बहुत पसीना आ रहा है", "Emergency card; title and action in Hindi, 112 and 108 buttons"],
    ["E3*", "Emergency MR", "Switch to मरा, type: माझ्या छातीत दुखत आहे आणि घाम येत आहे", "Emergency card; title and action in Marathi"],
    ["E4*", "Emergency", "Type: my face is drooping and my arm is weak", "Emergency card (stroke signs)"],
    ["E5*", "Urgent", "Type: My BP is 185/125", "Amber urgent card: see a doctor today"],
    ["E6*", "No false alarm", "Type: I get breathless when I climb stairs", "No emergency card; check-up continues"],
    ["L1", "Language", "Do a full check-up in Hindi, then Marathi", "Questions, results and explanation in the chosen language"],
    ["S1", "Explanation", "Wait for \u201cIn simple words\u201d after results", "Each sentence has F-chips; numbers match the report"],
    ["S2", "Follow-up", "Ask: What does HbA1c mean?", "Short answer in the same language, citing facts"],
    ["D1*", "Doctor brief", "Press \u201cDoctor summary\u201d, then \u201cShare\u201d", "SOAP brief; QR code and Open link; link shows the brief in a new tab"],
    ["A1*", "Account", "Do a check-up as guest, then sign up", "Guest check-up moves into the account (Health record shows it)"],
    ["A2*", "Account", "Sign in on another browser", "Same health record; another user cannot open it"],
    ["H1*", "Record", "Do two check-ups (A then B) signed in", "Both listed with values and care pills"],
    ["P1*", "Privacy", "Press the bin icon in chat", "Check-up deleted; it disappears from the record"],
    ["F1*", "No AI", "Run locally without any API key", "Messages, report reading, results and a rule-written summary still work"],
    ["M1*", "Mobile", "Open on a phone (390 px)", "No sideways scrolling; input stays at the bottom; language switch in the header"],
    ["U1*", "Automated", "Run: python -m pytest tests", "12 passed"]];
  b += `<h2>Test cases</h2><p class="small muted">* = works without an AI key. Fill the last column while testing.</p>` + table([["ID", "Area", "Steps", "Expected result", "Pass / fail"], ...T.map((r) => [...r, ""])], ["6%", "11%", "36%", "37%", "10%"]);
  b += `<h2>Reporting a bug</h2>${ul(["Test ID, browser and device", "Language used and the exact text typed", "Screenshot of the screen", "Which sample report was uploaded"])}`;
  return page("ClinIQ test guide", b);
}

(async () => {
  const outs = [["presentation/ClinIQ-Presentation-Plan.pdf", plan()], ["presentation/ClinIQ-Project-Report.pdf", report()], ["testing/ClinIQ-Test-Guide.pdf", testGuide()]];
  const br = await chromium.launch(); const p = await br.newPage();
  for (const [rel, html] of outs) {
    const tmp = path.join(IMG, "_" + path.basename(rel, ".pdf") + ".html");
    fs.writeFileSync(tmp, html);
    await p.goto("file://" + tmp); await p.waitForLoadState("networkidle");
    await p.pdf({ path: path.join(DOCS, rel), format: "A4", printBackground: true, displayHeaderFooter: true,
      headerTemplate: "<span></span>", footerTemplate: `<div style="font-size:8px;color:#5b6b63;width:100%;padding:0 15mm;display:flex;justify-content:space-between"><span>ClinIQ · ${path.basename(rel, ".pdf").replace("ClinIQ-", "").replace(/-/g, " ")}</span><span class="pageNumber"></span></div>`,
      margin: { top: "16mm", bottom: "16mm", left: "15mm", right: "15mm" } });
    console.log("wrote", rel);
  }
  await br.close();
})();
