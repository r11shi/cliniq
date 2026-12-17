// Builds docs/presentation/ClinIQ-Presentation.pptx
// Needs pptxgenjs, react, react-dom, react-icons and sharp on NODE_PATH, plus resized screenshots in IMG.
// Run: NODE_PATH=<node_modules> IMG=<jpg folder> node docs/build/deck.js
const path = require("path");
const pptxgen = require("pptxgenjs");
const React = require("react");
const RDS = require("react-dom/server");
const sharp = require("sharp");
const Lu = require("react-icons/lu");
const { NAMES } = require("./team");
const { applyTheme } = require(process.env.APPLY_THEME);

const IMG = process.env.IMG;
const OUT = path.join(__dirname, "..", "presentation", "ClinIQ-Presentation.pptx");
const img = (n) => path.join(IMG, n + ".jpg");

const THEME = {
  name: "ClinIQ Green", headFontFace: "Cambria", bodyFontFace: "Calibri",
  colors: { dk1: "0B2A1F", lt1: "FFFFFF", dk2: "0F7A55", lt2: "EEF6F1", accent1: "0F7A55", accent2: "1FA571",
    accent3: "E9A93A", accent4: "C8372D", accent5: "8DEBC0", accent6: "5B6B63", hlink: "0F7A55", folHlink: "0B6B47" },
};
const HEX = THEME.colors;

async function icon(Comp, color, size = 256) {
  const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size }));
  const buf = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
  pres.title = "ClinIQ: understand your lab report, screen your risk";
  pres.author = "ClinIQ team";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;
  const W = 13.333;

  // ---------- layouts ----------
  pres.defineSlideMaster({
    title: "TITLE_DARK", background: { color: HEX.dk1 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.7, y: 2.2, w: 8.2, h: 1.6, fontSize: 54, bold: true, color: C.background1, valign: "bottom", align: "left", margin: 0 }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: 0.7, y: 3.95, w: 8.2, h: 1.2, fontSize: 20, color: C.accent5, valign: "top", align: "left", margin: 0 }, text: "" } },
    ],
  });
  pres.defineSlideMaster({
    title: "SECTION", background: { color: HEX.dk2 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.7, y: 2.6, w: 9, h: 1.3, fontSize: 48, bold: true, color: C.background1, valign: "bottom", align: "left", margin: 0 }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: 0.7, y: 4.05, w: 9, h: 0.9, fontSize: 22, color: C.accent5, valign: "top", align: "left", margin: 0 }, text: "" } },
    ],
  });
  pres.defineSlideMaster({
    title: "CONTENT", background: { color: HEX.lt1 },
    margin: [0.5, 0.6, 0.6, 0.6],
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.85, fontSize: 36, bold: true, color: C.text1, valign: "middle", align: "left", margin: 0 }, text: "" } },
      { text: { text: "ClinIQ", options: { x: 0.6, y: 7.0, w: 2, h: 0.3, fontSize: 10, color: C.accent6, margin: 0 } } },
    ],
    slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.accent6, align: "right" },
  });

  const content = (section, title) => {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
    s.addText(title, { placeholder: "title" });
    return s;
  };
  const shadow = () => ({ type: "outer", blur: 8, offset: 2, angle: 90, color: "0B2A1F", opacity: 0.12 });
  const card = (s, x, y, w, h, fill = C.background2, name = "card") =>
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.18, fill: { color: fill }, line: { color: fill }, objectName: name });
  const shot = (s, file, x, y, w, name) => {
    const h = w / 1.581;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 0.04, y: y - 0.04, w: w + 0.08, h: h + 0.08, rectRadius: 0.12, fill: { color: C.background1 }, line: { color: "D5E3DB", width: 1 }, shadow: shadow(), objectName: name + " frame" });
    s.addImage({ path: img(file), x, y, w, h, objectName: name, altText: name });
    return h;
  };
  const txt = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, color: C.text1, fontSize: 16, valign: "top", ...o });

  const SECTIONS = ["Introduction and demo", "System design", "Machine learning", "Evaluation and wrap-up"];
  const sec = (i) => `${i + 1}. ${SECTIONS[i]}`;
  const who = (i) => `Presenter: ${NAMES[i]}.`;

  const I = {
    file: await icon(Lu.LuFileSearch, HEX.dk2), heart: await icon(Lu.LuHeartPulse, HEX.dk2), alert: await icon(Lu.LuShieldAlert, HEX.dk2),
    folder: await icon(Lu.LuFolderHeart, HEX.dk2), lang: await icon(Lu.LuLanguages, HEX.dk2), brain: await icon(Lu.LuBrain, HEX.dk2),
    list: await icon(Lu.LuListChecks, HEX.dk2), check: await icon(Lu.LuShieldCheck, HEX.dk2), steth: await icon(Lu.LuStethoscope, HEX.dk2),
    db: await icon(Lu.LuDatabase, HEX.dk2), qr: await icon(Lu.LuQrCode, HEX.dk2), test: await icon(Lu.LuFlaskConical, HEX.dk2),
    users: await icon(Lu.LuUsers, HEX.dk2), cloud: await icon(Lu.LuCloud, HEX.dk2), lock: await icon(Lu.LuLock, HEX.dk2),
  };
  const iconDot = (s, data, x, y, d = 0.62, name = "icon") => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: "DDF3E8" }, line: { color: "DDF3E8" }, objectName: name + " circle" });
    s.addImage({ data, x: x + d * 0.22, y: y + d * 0.22, w: d * 0.56, h: d * 0.56, objectName: name });
  };

  // ---------- 1. title ----------
  pres.addSection({ title: sec(0) });
  let s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: sec(0) });
  s.addText("ClinIQ", { placeholder: "title" });
  s.addText("Understand your lab report, screen your risk, keep your health record. In English, Hindi and Marathi.", { placeholder: "body" });
  txt(s, NAMES.join("   ·   "), { x: 0.7, y: 6.3, w: 9, h: 0.4, fontSize: 14, color: C.background1 });
  s.addImage({ path: img("16-mobile-chat"), x: 9.7, y: 0.75, w: 2.75, h: 2.75 * 1515 / 700, objectName: "Phone screenshot", altText: "ClinIQ chat on a phone" });
  s.addNotes(`${who(0)} Introduce the team and the one-line idea: ClinIQ reads a blood report, explains it in the patient's language, screens risk for five chronic diseases and tells them which doctor to see. It is screening and decision support, not a diagnosis.`);

  // ---------- 2. problem ----------
  s = content(sec(0), "Lab reports are hard to read");
  [["1 in 9", "Indian adults has diabetes (ICMR-INDIAB, 2023)"], ["English", "most reports are printed in English only"], ["Years", "chronic disease often goes unnoticed"]].forEach(([n, l], i) => {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.55, 3.8, 2.1, C.background2, `Stat ${i + 1}`);
    txt(s, n, { x: x + 0.3, y: 1.8, w: 3.2, h: 0.9, fontSize: 44, bold: true, color: C.text2, fontFace: "Cambria" });
    txt(s, l, { x: x + 0.3, y: 2.75, w: 3.2, h: 0.7, fontSize: 15, color: C.accent6 });
  });
  txt(s, [
    { text: "A patient gets HbA1c 7.6%, cholesterol 232 and BP 148/94 on one page.", options: { bullet: true, breakLine: true } },
    { text: "Generic chatbots guess numbers and can't say how accurate they are.", options: { bullet: true, breakLine: true } },
    { text: "Symptom checkers ask 40 fixed questions and ignore the report.", options: { bullet: true } },
  ], { x: 0.6, y: 4.1, w: 12, h: 2.2, fontSize: 18, paraSpaceAfter: 10 });
  s.addNotes(`${who(0)} Set up the problem: people get reports they cannot interpret, in a language they don't think in, and conditions like diabetes stay hidden for years. Existing tools either hallucinate or ignore lab values. The ICMR-INDIAB 2023 study (Lancet Diabetes & Endocrinology) estimated 101 million Indians with diabetes, about 1 in 9 adults.`);

  // ---------- 3. what it does ----------
  s = content(sec(0), "What ClinIQ does");
  const feats = [[I.file, "Explains the report", "Reads every value from the PDF or photo and compares it with guidelines"],
    [I.heart, "Screens 5 diseases", "Diabetes, high BP, heart disease, stroke, asthma: calibrated risk"],
    [I.steth, "Says what to do next", "Emergency, see a doctor soon or routine, plus which specialist"],
    [I.alert, "Catches emergencies", "Fixed rules in 3 languages, before any AI runs"],
    [I.folder, "Keeps a health record", "Values over time; a doctor summary shared by QR"],
    [I.lang, "Speaks your language", "English, Hindi and Marathi, typed or spoken"]];
  feats.forEach(([ic, t, d], i) => {
    const x = 0.6 + (i % 3) * 4.1, y = 1.55 + Math.floor(i / 3) * 2.6;
    card(s, x, y, 3.8, 2.3, C.background2, t);
    iconDot(s, ic, x + 0.3, y + 0.3, 0.7, t + " icon");
    txt(s, t, { x: x + 0.3, y: y + 1.12, w: 3.2, h: 0.45, fontSize: 19, bold: true });
    txt(s, d, { x: x + 0.3, y: y + 1.55, w: 3.2, h: 0.7, fontSize: 14, color: C.accent6 });
  });
  s.addNotes(`${who(0)} Walk through the six capabilities. Stress the framing: report interpretation plus risk screening plus record keeping. It never prescribes and never claims a final diagnosis.`);

  // ---------- 4. demo journey ----------
  s = content(sec(0), "A check-up in four steps");
  const steps = [["04-report-values", "1. Upload report", "Values read, user confirms"], ["05-adaptive-question", "2. Few questions", "Only the ones that matter"],
    ["06-results-care", "3. Results", "Risk + next step + doctor"], ["11-health-record", "4. Record", "Saved; share by QR"]];
  steps.forEach(([f, t, d], i) => {
    const x = 0.6 + i * 3.08;
    shot(s, f, x, 1.65, 2.85, t);
    txt(s, t, { x, y: 3.65, w: 2.85, h: 0.4, fontSize: 18, bold: true, color: C.text2 });
    txt(s, d, { x, y: 4.05, w: 2.85, h: 0.4, fontSize: 14, color: C.accent6 });
  });
  card(s, 0.6, 4.85, 12.1, 1.55, C.background2, "Demo tip");
  txt(s, [{ text: "Live demo: ", options: { bold: true, color: C.text2 } }, { text: "cliniq-rr4u.onrender.com. Upload sample report B (diabetes range): it reads 14 values, flags HbA1c 7.6% and BP 148/94, and suggests a diabetologist and cardiologist." }],
    { x: 0.95, y: 5.15, w: 11.4, h: 1.0, fontSize: 16, valign: "middle" });
  s.addNotes(`${who(0)} Do the live demo here (or use these screenshots if the network is slow; the free server can take a minute to wake, so open it before the talk). Upload docs/testing/sample-report-B, answer two questions, show the care card and the health record.`);

  // ---------- 5. safety + language ----------
  s = content(sec(0), "Safety first, in your language");
  shot(s, "14-emergency-hindi", 0.6, 1.5, 7.4, "Emergency alert in Hindi");
  const pts = [["Rules, not AI", "Emergency words in EN, HI and MR are matched by fixed patterns. They work even when every AI is down."],
    ["Shown immediately", "Chest pain with sweating triggers \u201ccall 112 / 108\u201d before any question."],
    ["AI can only add", "A model's output can raise an alert but never lower it."]];
  pts.forEach(([t, d], i) => {
    txt(s, t, { x: 8.5, y: 1.55 + i * 1.6, w: 4.2, h: 0.45, fontSize: 19, bold: true, color: C.text2 });
    txt(s, d, { x: 8.5, y: 2.0 + i * 1.6, w: 4.2, h: 1.0, fontSize: 15 });
  });
  s.addNotes(`${who(0)} Typed in Hindi: "मेरे सीने में दर्द हो रहा है और बहुत पसीना आ रहा है". The rule engine detects chest pain and sweating and shows the emergency card with 112 and 108. Then hand over to ${NAMES[1]} for the system design.`);

  // ---------- 6. section 2 ----------
  pres.addSection({ title: sec(1) });
  s = pres.addSlide({ masterName: "SECTION", sectionTitle: sec(1) });
  s.addText("System design", { placeholder: "title" });
  s.addText(`Part 2 · ${NAMES[1]}`, { placeholder: "body" });
  s.addNotes(`${who(1)} This part explains how the pieces fit together and why each job goes to rules, ML or an LLM.`);

  // ---------- 7. architecture ----------
  s = content(sec(1), "Architecture");
  const box = (t, x, y, w, h, kind, name) => {
    const st = { input: [C.background1, C.text2, C.text1], ai: ["FCEFD2", "E9A93A", C.text1], rule: ["DDF3E8", "1FA571", C.text1],
      ml: [C.text2, C.text2, C.background1], out: [C.text1, C.text1, C.background1], core: ["F3F7F5", "5B6B63", C.text1] }[kind];
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: st[0] }, line: { color: st[1], width: 1.25 }, objectName: name });
    s.addText(t, { isTextBox: true, x, y, w, h, margin: 0.06, fontSize: 12, color: st[2], align: "center", valign: "middle", objectName: name + " label" });
  };
  const line = (x1, y1, x2, y2, arrow = true, name = "connector") => {
    const o = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001,
      line: { color: "7C8C84", width: 1.25, endArrowType: arrow ? "triangle" : undefined }, objectName: name };
    if (x2 < x1) o.flipH = true;
    if (y2 < y1) o.flipV = true;
    s.addShape(pres.shapes.LINE, o);
  };
  // legend
  [["Rules (no AI)", "rule"], ["ML model", "ml"], ["LLM", "ai"]].forEach(([t, k], i) => box(t, 7.3 + i * 1.85, 0.62, 1.7, 0.38, k, "Legend " + t));
  // col 1 inputs
  box("Chat: text or voice\nEN · HI · MR", 0.75, 1.55, 1.95, 0.9, "input", "Chat input");
  box("Lab report\nPDF or photo", 0.75, 3.2, 1.95, 0.9, "input", "Report input");
  // col 2 understanding
  box("LLM extraction\nGemini / Gemma 4", 3.05, 1.55, 1.95, 0.9, "ai", "LLM extraction");
  box("Report parser\n+ vision model", 3.05, 3.2, 1.95, 0.9, "rule", "Report parser");
  line(2.7, 2.0, 3.05, 2.0); line(2.7, 3.65, 3.05, 3.65);
  // col 3 state
  box("Clinical state\nunits + ranges checked\npatient confirms", 5.35, 2.3, 1.95, 1.15, "core", "Clinical state");
  line(5.0, 2.0, 5.35, 2.6); line(5.0, 3.65, 5.35, 3.15);
  // col 4 engines
  const eng = [["Red-flag rules", "rule"], ["Guideline checker\nADA · AHA · WHO", "rule"], ["Risk models\nNHANES, calibrated", "ml"], ["Care engine\nlevel + specialist", "rule"], ["Question picker\ninformation gain", "ml"]];
  eng.forEach(([t, k], i) => box(t, 7.75, 1.35 + i * 0.78, 2.25, 0.64, k, "Engine " + t.split("\n")[0]));
  line(7.3, 2.87, 7.5, 2.87, false); line(7.5, 1.67, 7.5, 4.79, false);
  eng.forEach((_, i) => line(7.5, 1.67 + i * 0.78, 7.75, 1.67 + i * 0.78, true, "tick " + i));
  // col 5 output chain
  line(10.0, 1.67, 10.2, 1.67, false); line(10.0, 2.45, 10.2, 2.45, false); line(10.0, 3.23, 10.2, 3.23, false); line(10.0, 4.01, 10.2, 4.01, false);
  line(10.2, 1.67, 10.2, 4.01, false); line(10.2, 1.85, 10.45, 1.85);
  box("Numbered facts", 10.45, 1.55, 2.3, 0.6, "core", "Numbered facts");
  box("LLM writes summary,\nbrief, answers\nGemini / Gemma 4", 10.45, 2.45, 2.3, 0.95, "ai", "LLM writer");
  box("Fact checker\ndrops unbacked sentences", 10.45, 3.7, 2.3, 0.75, "rule", "Grounding verifier");
  box("Chat · Doctor brief\n· Health record", 10.45, 4.75, 2.3, 0.75, "out", "Outputs");
  line(11.6, 2.15, 11.6, 2.45); line(11.6, 3.4, 11.6, 3.7); line(11.6, 4.45, 11.6, 4.75);
  // loop back
  line(8.87, 4.99, 8.87, 5.55, false); line(8.87, 5.55, 0.45, 5.55, false); line(0.45, 5.55, 0.45, 2.0, false); line(0.45, 2.0, 0.75, 2.0);
  txt(s, "next question", { x: 4.3, y: 5.2, w: 1.6, h: 0.3, fontSize: 11, color: C.accent6, align: "center" });
  // infra strip
  card(s, 0.6, 5.95, 12.1, 0.75, C.background2, "Infrastructure");
  txt(s, "FastAPI (Python) + Next.js   ·   Docker on Render (free)   ·   SQLite / Postgres, encrypted   ·   Accounts: PBKDF2 + signed tokens", { x: 0.85, y: 5.95, w: 11.6, h: 0.75, fontSize: 14, valign: "middle", align: "center", color: C.text2 });
  s.addNotes(`${who(1)} Left to right: input comes in as chat or a report. An LLM only extracts structured values from free text; reports go through a deterministic parser (vision model for photos). Everything lands in a validated clinical state that the patient confirms. Five engines run on it: red-flag rules, guideline checks, the ML risk models, the care engine and the question picker, which loops back to ask the next most useful question. Their outputs become numbered facts; an LLM writes the explanation from those facts and a fact checker removes any sentence not backed by a fact.`);

  // ---------- 8. one job each ----------
  s = content(sec(1), "Each part does the job it is reliable at");
  const rows = [["Part", "Built with", "Why"], ["Safety rules", "Regex patterns, EN/HI/MR", "Cannot hallucinate; always runs first"], ["Guideline checker", "Published thresholds", "ADA, ACC/AHA, WHO, Asian BMI cut-offs"],
    ["Risk models", "Gradient boosting + logistic", "Measured accuracy on unseen people"], ["Question picker", "Expected information gain", "4–6 questions instead of 40"],
    ["Care engine", "Rules on flags + findings + risk", "Severity never comes from an LLM"], ["LLM router", "Gemini, Gemma 4 (live); MedGemma if self-hosted", "Language; falls back when a model is busy"],
    ["Fact checker", "Citation + number matching", "Every sentence must cite a fact"]];
  s.addTable(rows.map((r, i) => r.map((c) => ({ text: c, options: { bold: i === 0, color: i === 0 ? "FFFFFF" : "0B2A1F", fill: { color: i === 0 ? "0F7A55" : i % 2 ? "FFFFFF" : "EEF6F1" } } }))),
    { x: 0.6, y: 1.5, w: 12.1, colW: [2.6, 4.4, 5.1], fontSize: 15, rowH: 0.56, border: { type: "solid", pt: 0.5, color: "D5E3DB" }, valign: "middle", margin: [0.06, 0.12, 0.06, 0.12], objectName: "Component table" });
  s.addNotes(`${who(1)} The design principle: LLMs handle language, ML handles numbers, rules handle emergencies and severity. That division is what makes the system defensible.`);

  // ---------- 9. never invents ----------
  s = content(sec(1), "The AI never invents a number");
  shot(s, "07-explanation", 0.6, 1.5, 7.4, "Explanation with fact chips");
  const p9 = [["Numbered facts", "Code and ML produce facts F1, F2, … with exact values."], ["Cited sentences", "The LLM must cite facts (the F-chips). A number that isn't in a cited fact deletes the sentence."],
    ["Always answers", "If every model is busy, the summary is written by rules, so the user still gets a result."]];
  p9.forEach(([t, d], i) => {
    txt(s, t, { x: 8.5, y: 1.55 + i * 1.6, w: 4.2, h: 0.45, fontSize: 19, bold: true, color: C.text2 });
    txt(s, d, { x: 8.5, y: 2.0 + i * 1.6, w: 4.2, h: 1.0, fontSize: 15 });
  });
  s.addNotes(`${who(1)} Point at the small F-chips: each sentence of the explanation is linked to facts computed by code. The verifier rejects sentences without citations, numbers that don't match, medicine doses, definitive diagnoses and garbled script. The LLM router tries Gemini Flash-Lite, then Gemma 4 (both from Google AI Studio's free tier), with daily caps per model. Groq, OpenRouter and a self-hosted MedGemma can be added with environment variables; the live free deployment uses only Gemini and Gemma 4.`);

  // ---------- 10. record, brief, deploy ----------
  s = content(sec(1), "Record, doctor brief and deployment");
  shot(s, "10-doctor-brief", 0.6, 1.5, 6.2, "Doctor brief");
  const p10 = [[I.qr, "Doctor brief (SOAP)", "Shared by QR; every line traceable to its source"], [I.lock, "Accounts and privacy", "PBKDF2 password hashes, signed tokens, encrypted check-ups"],
    [I.cloud, "Free deployment", "One Docker image on Render; no server to manage"]];
  p10.forEach(([ic, t, d], i) => {
    iconDot(s, ic, 7.3, 1.6 + i * 1.6, 0.7, t);
    txt(s, t, { x: 8.2, y: 1.6 + i * 1.6, w: 4.5, h: 0.4, fontSize: 19, bold: true, color: C.text2 });
    txt(s, d, { x: 8.2, y: 2.02 + i * 1.6, w: 4.5, h: 0.8, fontSize: 15 });
  });
  s.addNotes(`${who(1)} The doctor brief follows the SOAP format (Subjective, Objective, Assessment, Plan) and marks each value as coming from the patient or the report. It is shared with a QR code. The whole app is one Docker image on Render's free plan. Hand over to ${NAMES[2]} for the ML.`);

  // ---------- 11. section 3 ----------
  pres.addSection({ title: sec(2) });
  s = pres.addSlide({ masterName: "SECTION", sectionTitle: sec(2) });
  s.addText("Machine learning", { placeholder: "title" });
  s.addText(`Part 3 · ${NAMES[2]}`, { placeholder: "body" });
  s.addNotes(`${who(2)} This part covers the data, the training method and the results of the five risk models.`);

  // ---------- 12. data ----------
  s = content(sec(2), "Real data: CDC NHANES, 2013 to 2023");
  [["29,951", "adults with real lab tests"], ["4", "survey rounds, newest 2021–23"], ["29", "features per person"], ["0", "synthetic rows"]].forEach(([n, l], i) => {
    const x = 0.6 + i * 3.08;
    card(s, x, 1.5, 2.85, 1.75, C.background2, "Data stat " + (i + 1));
    txt(s, n, { x: x + 0.25, y: 1.65, w: 2.4, h: 0.85, fontSize: 40, bold: true, color: C.text2, fontFace: "Cambria" });
    txt(s, l, { x: x + 0.25, y: 2.5, w: 2.4, h: 0.6, fontSize: 14, color: C.accent6 });
  });
  const cmp = [["Dataset", "People", "Why not / why"], ["Kaggle Pima diabetes", "768", "Tiny, women of one community, 1988"], ["UCI heart", "303", "Tiny, 1988"],
    ["NFHS-5 / LASI (India)", "Large", "No HbA1c or lipid panel / needs an access application"], ["NHANES (used)", "29,951", "Free, real labs + exam + questionnaire, national, recent"]];
  s.addTable(cmp.map((r, i) => r.map((c) => ({ text: c, options: { bold: i === 0 || i === 4, color: i === 0 ? "FFFFFF" : "0B2A1F", fill: { color: i === 0 ? "0F7A55" : i === 4 ? "DDF3E8" : "FFFFFF" } } }))),
    { x: 0.6, y: 3.6, w: 12.1, colW: [3.4, 1.6, 7.1], fontSize: 15, rowH: 0.5, border: { type: "solid", pt: 0.5, color: "D5E3DB" }, valign: "middle", margin: [0.05, 0.12, 0.05, 0.12], objectName: "Dataset comparison" });
  s.addNotes(`${who(2)} Answer "why this dataset" up front. NHANES is the only free national survey where the same person answers a questionnaire, is measured by staff and gives blood. We use the four newest rounds; the newest was released in 2024–25. 29,951 adults is about 40 times the popular Kaggle dataset, and every row is a real person.`);

  // ---------- 13. temporal split ----------
  s = content(sec(2), "Honest test: train on the past, test on the newest year");
  const rounds = [["2013–14", "6.1k"], ["2015–16", "6.0k"], ["2017–Mar 2020", "9.7k"], ["Aug 2021–Aug 2023", "8.2k"]];
  rounds.forEach(([r, n], i) => {
    const x = 0.6 + i * 3.08, test = i === 3;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.8, w: 2.85, h: 1.5, rectRadius: 0.16, fill: { color: test ? "E9A93A" : "0F7A55" }, line: { color: test ? "E9A93A" : "0F7A55" }, objectName: "Round " + r });
    txt(s, r, { x: x + 0.2, y: 1.95, w: 2.45, h: 0.5, fontSize: 18, bold: true, color: test ? C.text1 : C.background1 });
    txt(s, n + " adults", { x: x + 0.2, y: 2.5, w: 2.45, h: 0.5, fontSize: 15, color: test ? C.text1 : C.background1 });
  });
  txt(s, "TRAIN  ·  21,798 adults", { x: 0.6, y: 3.45, w: 9.0, h: 0.45, fontSize: 16, bold: true, color: C.text2, align: "center" });
  txt(s, "TEST  ·  8,153 never seen", { x: 9.84, y: 3.45, w: 2.85, h: 0.45, fontSize: 16, bold: true, color: "A8701A", align: "center" });
  card(s, 0.6, 4.4, 12.1, 1.9, C.background2, "Why temporal");
  txt(s, [
    { text: "A random 80/20 split mixes people from the same years and flatters the model.", options: { bullet: true, breakLine: true } },
    { text: "Testing on a later survey round is how a deployed model is really used.", options: { bullet: true, breakLine: true } },
    { text: "The test round is never used for training, tuning, calibration or conformal thresholds.", options: { bullet: true } },
  ], { x: 0.95, y: 4.6, w: 11.4, h: 1.5, fontSize: 16, paraSpaceAfter: 8 });
  s.addNotes(`${who(2)} This is called temporal validation. We train on 2013 to March 2020 and test on August 2021 to August 2023, the newest round. Nothing from the test round touches training or tuning, so there is no leakage.`);

  // ---------- 14. pipeline ----------
  s = content(sec(2), "One model per disease, eight steps");
  const pipe = [["Features", "29: labs, BP, BMI, smoking, history"], ["Two models", "Gradient boosting + logistic"], ["Pick on calibration set", "Better one or their average"],
    ["Missing-data training", "Hide whole groups at random"], ["Calibration", "Isotonic: 30% means 30%"], ["Conformal prediction", "Likely / unlikely / uncertain"],
    ["Explanations", "Which values drive the risk"], ["Smart questions", "Highest information gain next"]];
  pipe.forEach(([t, d], i) => {
    const x = 0.6 + (i % 4) * 3.08, y = 1.55 + Math.floor(i / 4) * 2.55;
    card(s, x, y, 2.85, 2.2, i < 4 ? C.background2 : "DDF3E8", t);
    s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: y + 0.25, w: 0.55, h: 0.55, fill: { color: C.text2 }, line: { color: C.text2 }, objectName: "Step " + (i + 1) });
    s.addText(String(i + 1), { isTextBox: true, x: x + 0.25, y: y + 0.25, w: 0.55, h: 0.55, margin: 0, align: "center", valign: "middle", fontSize: 16, bold: true, color: C.background1 });
    txt(s, t, { x: x + 0.25, y: y + 0.95, w: 2.4, h: 0.45, fontSize: 17, bold: true });
    txt(s, d, { x: x + 0.25, y: y + 1.4, w: 2.4, h: 0.7, fontSize: 14, color: C.accent6 });
  });
  s.addNotes(`${who(2)} Gradient boosting (many small decision trees) is the standard for tabular data and handles missing values natively; logistic regression is the interpretable baseline. We pick on a separate calibration split. Isotonic calibration makes probabilities honest; conformal prediction (alpha 0.1) lets the model say "uncertain". Occlusion gives explanations, and expected information gain picks the next question.`);

  // ---------- 15. results chart ----------
  s = content(sec(2), "Results: AUROC on unseen people");
  s.addChart(pres.charts.BAR, [
    { name: "Newest round (2021–23, n = 8,148)", labels: ["Diabetes", "Heart disease", "High BP", "Stroke", "Asthma"], values: [0.917, 0.829, 0.813, 0.767, 0.625] },
    { name: "All questions asked (2017–18, n = 5,852)", labels: ["Diabetes", "Heart disease", "High BP", "Stroke", "Asthma"], values: [0.939, 0.894, 0.832, 0.815, 0.772] },
  ], { x: 0.6, y: 1.45, w: 8.1, h: 5.3, barDir: "col", barGrouping: "clustered", chartColors: ["0F7A55", "8DEBC0"],
    valAxisMinVal: 0.5, valAxisMaxVal: 1.0, valAxisMajorUnit: 0.1, valAxisLabelFormatCode: "0.0", dataLabelFormatCode: "0.00",
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 11, dataLabelColor: "0B2A1F", dataLabelFontFace: "+mn-lt",
    catAxisLabelColor: "5B6B63", valAxisLabelColor: "5B6B63", catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", catAxisLabelFontSize: 12, valAxisLabelFontSize: 11,
    valGridLine: { color: "E4ECE8", size: 0.75 }, catGridLine: { style: "none" },
    showLegend: true, legendPos: "b", legendFontSize: 12, legendFontFace: "+mn-lt", legendColor: "5B6B63",
    showTitle: false, objectName: "AUROC chart" });
  card(s, 9.1, 1.55, 3.6, 5.1, C.background2, "How to read AUROC");
  txt(s, "How to read it", { x: 9.4, y: 1.8, w: 3.0, h: 0.45, fontSize: 19, bold: true, color: C.text2 });
  txt(s, [
    { text: "Pick one person with the disease and one without: AUROC is how often the sick person gets the higher risk.", options: { breakLine: true } },
    { text: " ", options: { breakLine: true } },
    { text: "0.5 = coin flip", options: { bullet: true, breakLine: true } }, { text: "0.8–0.9 = very good", options: { bullet: true, breakLine: true } }, { text: "above 0.9 = excellent", options: { bullet: true } },
  ], { x: 9.4, y: 2.35, w: 3.0, h: 3.9, fontSize: 15 });
  s.addNotes(`${who(2)} Dark bars: the strict test on the newest round. Light bars: the same pipeline tested on 2017–18 when every question was asked. Diabetes reaches 0.92 on the newest round with a 95% confidence interval of 0.91 to 0.93.`);

  // ---------- 16. why lower + checks ----------
  s = content(sec(2), "Why the newest round scores lower");
  const why = [["No family-history or chest-pain questions", "The 2021–23 survey skipped them. Asthma depends most on family history (0.77 → 0.63). The app does ask them."],
    ["Different BP machine", "Automatic cuff from 2017; fewer people had blood tests (~70% vs ~90%)."], ["Post-COVID population", "Exactly the kind of shift a temporal test is meant to catch."]];
  why.forEach(([t, d], i) => {
    const y = 1.55 + i * 1.25;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y: y + 0.05, w: 0.5, h: 0.5, fill: { color: "E9A93A" }, line: { color: "E9A93A" }, objectName: "Reason " + (i + 1) });
    s.addText(String(i + 1), { isTextBox: true, x: 0.6, y: y + 0.05, w: 0.5, h: 0.5, margin: 0, align: "center", valign: "middle", fontSize: 15, bold: true, color: C.text1 });
    txt(s, t, { x: 1.35, y, w: 5.6, h: 0.42, fontSize: 18, bold: true });
    txt(s, d, { x: 1.35, y: y + 0.42, w: 5.6, h: 0.75, fontSize: 14, color: C.accent6 });
  });
  const checks = [["78% / 86%", "diabetes sensitivity / specificity"], ["≤ 4.1 pts", "calibration error, every disease"], ["0.92", "diabetes AUROC, Asian participants"], ["87–94%", "conformal coverage (target 90%)"]];
  checks.forEach(([n, l], i) => {
    const x = 7.4 + (i % 2) * 2.7, y = 1.55 + Math.floor(i / 2) * 2.0;
    card(s, x, y, 2.5, 1.75, C.background2, l);
    txt(s, n, { x: x + 0.2, y: y + 0.25, w: 2.1, h: 0.7, fontSize: 28, bold: true, color: C.text2, fontFace: "Cambria" });
    txt(s, l, { x: x + 0.2, y: y + 0.95, w: 2.1, h: 0.7, fontSize: 13, color: C.accent6 });
  });
  card(s, 0.6, 5.55, 12.1, 0.95, "FCEFD2", "Honest caveat");
  txt(s, "Honest caveat: a good logistic regression is within ~0.01 AUROC. Our gain is calibration, \u201cI'm not sure\u201d, missing-data handling, explanations and adaptive questions.", { x: 0.9, y: 5.55, w: 11.5, h: 0.95, fontSize: 15, valign: "middle" });
  s.addNotes(`${who(2)} Explain the drop as a strength: we can name every cause. Then show the clinical metrics: when the model says "likely" for diabetes it catches 78% of cases with 86% specificity; calibration error is at most 4.1 points; it holds on Asian participants. Hand over to ${NAMES[3]}.`);

  // ---------- 17. section 4 ----------
  pres.addSection({ title: sec(3) });
  s = pres.addSlide({ masterName: "SECTION", sectionTitle: sec(3) });
  s.addText("Evaluation and wrap-up", { placeholder: "title" });
  s.addText(`Part 4 · ${NAMES[3]}`, { placeholder: "body" });
  s.addNotes(`${who(3)} This part covers the MedGemma benchmarks, how we tested the app, the limits and what comes next.`);

  // ---------- 18. MedGemma ----------
  s = content(sec(3), "MedGemma: can a small open medical model help?");
  s.addChart(pres.charts.BAR, [
    { name: "MedGemma 2 (4-bit, CPU)", labels: ["MedQA (US licensing)", "PubMedQA (research)", "MedMCQA (Indian PG entrance)"], values: [65.4, 71.5, 55.2] },
    { name: "Always the most common answer", labels: ["MedQA (US licensing)", "PubMedQA (research)", "MedMCQA (Indian PG entrance)"], values: [27.7, 55.2, 32.0] },
  ], { x: 0.6, y: 1.45, w: 7.9, h: 5.3, barDir: "col", barGrouping: "clustered", chartColors: ["0F7A55", "C9D6CF"],
    valAxisMinVal: 0, valAxisMaxVal: 100, valAxisMajorUnit: 20, valAxisLabelFormatCode: "0\"%\"", dataLabelFormatCode: "0.0\"%\"",
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 11, dataLabelColor: "0B2A1F", dataLabelFontFace: "+mn-lt",
    catAxisLabelColor: "5B6B63", valAxisLabelColor: "5B6B63", catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", catAxisLabelFontSize: 12, valAxisLabelFontSize: 11,
    valGridLine: { color: "E4ECE8", size: 0.75 }, catGridLine: { style: "none" },
    showLegend: true, legendPos: "b", legendFontSize: 12, legendFontFace: "+mn-lt", legendColor: "5B6B63", objectName: "Benchmark chart" });
  const bm = [["What we measured", "MedQA n = 1,273 · PubMedQA n = 1,000 · MedMCQA n = 500, with 95% intervals; every answer saved"],
    ["Where it fits", "Optional, self-hosted model (MEDGEMMA_URL). First choice for the doctor brief when a server is connected"],
    ["Not in the free live app", "Needs ~6 GB RAM; the free server has 512 MB. On a 4-core CPU a brief takes ~4 minutes"]];
  bm.forEach(([t, d], i) => {
    txt(s, t, { x: 8.9, y: 1.55 + i * 1.75, w: 3.8, h: 0.45, fontSize: 18, bold: true, color: C.text2 });
    txt(s, d, { x: 8.9, y: 2.0 + i * 1.75, w: 3.8, h: 1.2, fontSize: 15 });
  });
  s.addNotes(`${who(3)} MedGemma 2 E4B, Google's open medical model, quantised to 4 bits and run with llama.cpp on 4 CPU threads, no GPU. The answer is read from the model's probabilities for each option, so there is no answer parsing and no invalid outputs. MedQA 65.4% is above the roughly 60% level used to describe passing the US licensing exam. Be clear: these benchmarks test the model, not our app. We ran them to decide whether a small open medical model could replace paid APIs for writing the doctor brief. It is wired in as an optional provider, but the free live deployment uses Gemini and Gemma 4 because MedGemma needs about 6 GB of RAM.`);

  // ---------- 19. testing ----------
  s = content(sec(3), "How we tested it");
  const tests = [[I.test, "Automated tests", "12 tests: red flags, guideline rules, report units, verifier, auth, full API flow, no-AI fallback"],
    [I.file, "Sample reports", "4 fictional PDFs: healthy, diabetes range, kidney + anaemia, SI units. All 14 values read correctly"],
    [I.users, "Real browser", "Full sign-up → report → results → record flow on the live site, desktop and 390 px phone"],
    [I.lang, "3 languages", "Emergency detection checked in English, Hindi and Marathi phrases"]];
  tests.forEach(([ic, t, d], i) => {
    const x = 0.6 + (i % 2) * 6.15, y = 1.55 + Math.floor(i / 2) * 2.55;
    card(s, x, y, 5.95, 2.25, C.background2, t);
    iconDot(s, ic, x + 0.3, y + 0.3, 0.7, t);
    txt(s, t, { x: x + 1.25, y: y + 0.35, w: 4.4, h: 0.5, fontSize: 19, bold: true });
    txt(s, d, { x: x + 1.25, y: y + 0.85, w: 4.4, h: 1.2, fontSize: 15, color: C.accent6 });
  });
  s.addNotes(`${who(3)} The test guide (docs/testing/ClinIQ-Test-Guide.pdf) lists every test case with the expected result. The sample reports are fictional and marked as such.`);

  // ---------- 20. limits + future ----------
  s = content(sec(3), "Limits and next steps");
  card(s, 0.6, 1.55, 5.95, 4.9, C.background2, "Limits");
  txt(s, "Limits", { x: 0.95, y: 1.8, w: 5.3, h: 0.5, fontSize: 22, bold: true, color: C.text2 });
  txt(s, [
    { text: "US survey data; no Indian clinical validation yet", options: { bullet: true, breakLine: true } },
    { text: "Labels are \u201ca doctor told you\u201d, so undiagnosed people count as healthy", options: { bullet: true, breakLine: true } },
    { text: "Free AI tiers have daily limits (rules take over)", options: { bullet: true, breakLine: true } },
    { text: "Not a medical device", options: { bullet: true } },
  ], { x: 0.95, y: 2.45, w: 5.3, h: 3.8, fontSize: 16, paraSpaceAfter: 10 });
  card(s, 6.75, 1.55, 5.95, 4.9, "DDF3E8", "Next steps");
  txt(s, "Next steps", { x: 7.1, y: 1.8, w: 5.3, h: 0.5, fontSize: 22, bold: true, color: C.text2 });
  txt(s, [
    { text: "Validate on Indian data (LASI, ICMR-INDIAB)", options: { bullet: true, breakLine: true } },
    { text: "Pilot with a clinic and community health workers", options: { bullet: true, breakLine: true } },
    { text: "More languages and report formats", options: { bullet: true, breakLine: true } },
    { text: "Native-speaker review of Hindi and Marathi safety text", options: { bullet: true } },
  ], { x: 7.1, y: 2.45, w: 5.3, h: 3.8, fontSize: 16, paraSpaceAfter: 10 });
  s.addNotes(`${who(3)} Say the limits out loud before the examiners do. The most important next step is validation on Indian data.`);

  // ---------- 21. close ----------
  s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: sec(3) });
  s.addText("Thank you", { placeholder: "title" });
  s.addText("Questions?   Live: cliniq-rr4u.onrender.com", { placeholder: "body" });
  NAMES.forEach((n, i) => txt(s, [{ text: n, options: { bold: true, breakLine: true } }, { text: SECTIONS[i], options: { color: C.accent5 } }],
    { x: 0.7 + i * 3.1, y: 5.7, w: 2.9, h: 0.9, fontSize: 14, color: C.background1 }));
  s.addNotes(`${who(3)} Close, then take questions. Route ML questions to ${NAMES[2]}, architecture questions to ${NAMES[1]}, product and demo questions to ${NAMES[0]}.`);

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
