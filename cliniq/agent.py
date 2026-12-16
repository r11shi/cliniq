"""Language-model steps, each bounded by validation and the grounding verifier.

* understand(): free text in any supported language -> validated structured state.
* patient_summary(): grounded plain-language explanation in the patient's language.
* doctor_brief(): grounded SOAP-style brief, MedGemma first.
The models never set risk numbers or safety levels; they only read and write text.
"""
from .features import BY_KEY, QUESTION_KEYS
from .i18n import LANGUAGES
from .llm import router
from .redflags import ACUTE
from .verifier import facts_block, parse_json, verify

UNDERSTAND = """You convert a patient's message into structured data for a clinical intake form.
The message may be in English, Hindi, Marathi or a mix, in any script.

Return only JSON with these keys:
"english": faithful English translation of the message,
"values": numbers the patient states about themselves, using only these keys: {numeric},
"answers": true/false only for these yes/no items when the message clearly answers them: {binary},
"acute": a list of these current-symptom codes that the message clearly describes: {acute},
"symptoms": short English phrases for other symptoms mentioned (for example "cough for 2 weeks"),
"duration": how long the main problem has lasted, in English, or null.

Rules: include only what the message states. Never infer or guess. Blood pressure "150/95" means sbp 150, dbp 95.
Message:
"""

SUMMARY = """You explain a health check-in to a patient in {language}. Use simple words a person with limited schooling understands.
Use only the numbered facts below. Every sentence must cite the fact IDs it relies on.
Do not diagnose. Say "may", "suggests" or "is in the range of". Never mention medicines or doses.
If there is an emergency or urgent flag, the first sentence must repeat its advice.
Cover: what was measured and what stands out, what the estimates mean (they come from a survey-trained model and are not a diagnosis), and what to ask the doctor.
Keep numbers exactly as written in the facts. Write at most 8 sentences.
Write every sentence in {language}: translate the meaning of the facts, never copy an English fact sentence. Medical test names such as HbA1c, BP or HDL may stay in English.

Return only JSON: {{"sentences": [{{"text": "...", "cites": ["F1"]}}]}}

Facts:
{facts}"""

BRIEF = """You are a clinical documentation assistant preparing a pre-consultation brief for a physician.
Use only the numbered facts. Every sentence must cite the fact IDs it relies on. Be concise and clinical.
Sections: "subjective" (patient-reported complaint, symptoms and history), "objective" (measured values with units),
"assessment" (patterns in the data and model estimates, phrased as considerations, never as diagnoses),
"plan_considerations" (what to verify or ask next; information still missing). Do not recommend medicines or doses.
Keep numbers exactly as written in the facts.

Return only JSON: {{"sentences": [{{"section": "subjective|objective|assessment|plan_considerations", "text": "...", "cites": ["F1"]}}]}}

Facts:
{facts}"""


def _is_json(text):
    try:
        parse_json(text)
        return True
    except ValueError:
        return False


def _has_sentences(text):
    try:
        s = parse_json(text).get("sentences")
        return isinstance(s, list) and len(s) > 0
    except ValueError:
        return False


ASK = """You are ClinIQ, a careful health assistant helping a person understand their lab report and health risks. Reply in {language}, in simple words.
Answer the person's question using the numbered facts about them, plus general health education where needed.
Every sentence must cite either fact IDs (for anything about this person) or "G" (for general medical knowledge).
Rules: never diagnose, never name medicines or doses, never contradict a safety fact. If the question needs a doctor, say so.
A "G" sentence must not contain numbers about this person. At most 5 sentences.
Write every sentence in {language}; test names such as HbA1c or BP may stay in English.

Return only JSON: {{"sentences": [{{"text": "...", "cites": ["F1"] or ["G"]}}]}}

Facts:
{facts}

Question: {question}"""


def answer_question(facts, question, language):
    general = {"id": "G", "kind": "general", "text": "General health education (not specific to this person)",
               "source": "model knowledge"}
    prompt = ASK.format(facts=facts_block(facts), language=LANGUAGES.get(language, "English"), question=question[:600])
    reply = router.chat("chat", [{"role": "user", "content": prompt}], max_tokens=700, temperature=0.3,
                        json_mode=True, accept=_has_sentences)
    result = verify(parse_json(reply["text"]).get("sentences", []), facts + [general])
    result["model"] = {k: reply[k] for k in ("provider", "model", "seconds")}
    return result


def understand(text, language):
    numeric = [k for k, f in BY_KEY.items() if f.kind == "number"]
    prompt = UNDERSTAND.format(numeric=", ".join(numeric), binary=", ".join(QUESTION_KEYS),
                               acute=", ".join(ACUTE)) + text
    reply = router.chat("extract", [{"role": "user", "content": prompt}], max_tokens=700,
                        temperature=0, json_mode=True, accept=_is_json)
    data = parse_json(reply["text"])
    values = {}
    for key, value in (data.get("values") or {}).items():
        feature = BY_KEY.get(key)
        try:
            number = float(value)
        except (TypeError, ValueError):
            continue
        if feature and feature.kind == "number" and feature.low <= number <= feature.high:
            values[key] = number
    answers = {k: bool(v) for k, v in (data.get("answers") or {}).items()
               if k in QUESTION_KEYS and isinstance(v, bool)}
    acute = [a for a in data.get("acute") or [] if a in ACUTE]
    symptoms = [str(s)[:80] for s in (data.get("symptoms") or [])][:12]
    return {"english": str(data.get("english") or "")[:2000], "values": values, "answers": answers,
            "acute": acute, "symptoms": symptoms, "duration": data.get("duration"),
            "model": {k: reply[k] for k in ("provider", "model", "seconds")}}


def build_facts(state, assessment, findings, safety):
    """Numbered facts drawn only from the session state and engine outputs."""
    facts = []

    def add(kind, text, source):
        facts.append({"id": f"F{len(facts) + 1}", "kind": kind, "text": text, "source": source})

    if safety["level"] != "none":
        for f in safety["flags"]:
            add("safety", f"{f['level'].upper()}: {f['reason']} Advice: {f['action']}", "red-flag engine")
    if state.get("complaint_en"):
        add("statement", f"Patient says: \"{state['complaint_en']}\"", "patient")
    for s in state.get("symptoms", []):
        add("symptom", f"Reported symptom: {s}", "patient")
    values = state.get("values", {})
    for key, item in values.items():
        f = BY_KEY[key]
        if f.kind == "number":
            add("measurement", f"{f.label}: {item['value']:g} {f.unit} (from {item['source']})", item["source"])
        else:
            add("answer", f"{f.label}: {'yes' if item['value'] else 'no'} (patient answer)", "patient")
    for fd in findings:
        add("guideline", f"{fd['text']} [{fd['source']}]", fd["source"])
    if assessment.get("ready"):
        for row in assessment["conditions"]:
            pct = round(row["probability"] * 100)
            base = round(row["baseline"] * 100)
            add("model", f"Survey-trained model estimate, {row['label']}: {pct}% (average adult in the survey: {base}%), "
                         f"status {row['status'].replace('_', ' ')}", "NHANES model")
    missing = [BY_KEY[k].label for k in ("hba1c", "sbp", "total_chol", "hdl", "creatinine") if k not in values]
    if missing:
        add("gap", "Not yet available: " + ", ".join(missing), "intake")
    return facts


def _grounded(task, template, facts, language=None, max_tokens=1200):
    prompt = template.format(facts=facts_block(facts), language=LANGUAGES.get(language, "English"))
    reply = router.chat(task, [{"role": "user", "content": prompt}], max_tokens=max_tokens, temperature=0.2,
                        json_mode=True, accept=_has_sentences)
    sentences = parse_json(reply["text"]).get("sentences", [])
    result = verify(sentences if isinstance(sentences, list) else [], facts)
    result["model"] = {k: reply[k] for k in ("provider", "model", "seconds")}
    return result


def patient_summary(facts, language):
    return _grounded("summary", SUMMARY, facts, language)


def doctor_brief(facts):
    return _grounded("brief", BRIEF, facts, max_tokens=1600)


def facts_fallback(facts, sections=False):
    """When every language model is unavailable: restate the key facts directly, each citing itself.

    Nothing is generated, so the result is grounded by construction. The user still gets an answer.
    """
    keep = [f for f in facts if f["kind"] in ("safety", "guideline")]
    keep += [f for f in facts if f["kind"] == "model" and "status flagged" in f["text"]]
    if not keep:
        keep = [f for f in facts if f["kind"] in ("measurement", "model")][:4]
    section = {"safety": "assessment", "guideline": "objective", "model": "assessment", "measurement": "objective"}
    sentences = [{"text": f["text"], "cites": [f["id"]], **({"section": section.get(f["kind"], "objective")} if sections else {})}
                 for f in keep[:8]]
    return {"sentences": sentences, "dropped": [], "grounding_rate": 1.0 if sentences else None,
            "model": {"provider": "rules", "model": "fact list (no AI available)", "seconds": 0}}
