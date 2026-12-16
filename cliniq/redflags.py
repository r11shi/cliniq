"""Emergency and urgent-care red flags, independent of any language model.

Three inputs, any of which can trigger: the structured acute-symptom checklist,
multilingual keyword matching on the patient's own words, and measured values.
The engine runs before and after every model call, and model output can never
lower its level.
"""
import re
import unicodedata

EMERGENCY_NUMBER = "112"
AMBULANCE_NUMBER = "108"

ACUTE = {
    "face_droop": "One side of the face drooping",
    "arm_weakness": "Sudden weakness or numbness in an arm or leg",
    "speech_difficulty": "Sudden trouble speaking or understanding",
    "chest_pain_now": "Chest pain or pressure right now",
    "chest_pain_long": "Chest pain lasting more than 15 minutes or at rest",
    "sweating_nausea": "Sweating, nausea or pain spreading to arm, jaw or back",
    "breathless_rest": "Breathless at rest",
    "cannot_speak_sentences": "Too breathless to speak full sentences",
    "blue_lips": "Blue or grey lips",
    "confusion": "New confusion or extreme drowsiness",
    "fainted": "Fainted or lost consciousness",
    "sudden_severe_headache": "Sudden, severe headache (worst ever)",
    "vision_loss": "Sudden loss of vision",
    "vomiting_repeated": "Repeated vomiting",
}

# Patterns for EN, Hindi and Marathi (Devanagari) and common romanised forms.
# Matching is deliberately broad: a false alarm costs less than a miss.
PATTERNS = {
    "face_droop": [r"face (is )?(drooping|droop|fallen|crooked|numb)", r"mouth (is )?(crooked|twisted|drooping)",
                   r"मुंह टेढ़ा", r"चेहरा टेढ़ा", r"तोंड वाकड", r"चेहरा वाकड", r"muh tedha", r"tond wakd"],
    "arm_weakness": [r"(arm|leg|hand|side) (is |feels )?(weak|numb|paralys|not moving)", r"can'?t (move|lift) (my )?(arm|leg|hand)",
                     r"paralys", r"लकवा", r"हाथ (सुन्न|कमजोर)", r"पैर (सुन्न|कमजोर)", r"अर्धांगवायू", r"हात (बधीर|सुन्न|कमजोर)",
                     r"lakwa", r"lakva"],
    "speech_difficulty": [r"(slurred|slurring) speech", r"can'?t (speak|talk)", r"trouble (speaking|talking)", r"speech (is )?slurred",
                          r"बोल नहीं (पा|सक)", r"ज़ुबान लड़खड़ा", r"जुबान लड़खड़ा", r"बोलता येत नाही", r"बोलायला त्रास"],
    "chest_pain_now": [r"chest (pain|pressure|tightness|heaviness)", r"pain in (my |the )?chest", r"heart attack",
                       r"सीने में दर्द", r"छाती में दर्द", r"सीने में (भारीपन|जकड़न)", r"छातीत (दुख|वेदना|कळ|जड)",
                       r"seene me(in)? dard", r"chhati me(in)? dard", r"chaati me(in)? dard", r"chhatit dukh"],
    "chest_pain_long": [r"(chest|सीने|छाती).{0,40}(\d{2,}\s*(min|minute|मिनट|मिनिट)|hour|घंटे|तास)",
                        r"(chest|सीने|छाती).{0,40}(at rest|while resting|आराम|विश्रांती)"],
    "sweating_nausea": [r"sweat", r"(pain|dard).{0,30}(left arm|jaw|back)", r"पसीना", r"घाम", r"paseena", r"pasina"],
    "breathless_rest": [r"(can'?t|cannot|unable to|hard to) breathe", r"breathless (at|while) rest", r"gasping",
                        r"सांस (नहीं|लेने में (बहुत )?(तकलीफ|दिक्कत))", r"दम घुट", r"श्वास (घेता येत नाही|घ्यायला त्रास)",
                        r"धाप लाग", r"saans (nahi|lene me)", r"sans nahi"],
    "cannot_speak_sentences": [r"can'?t (finish|complete) (a )?sentence", r"too breathless to (speak|talk)"],
    "blue_lips": [r"(lips|face) (are |is |turning )?(blue|grey|gray)", r"होंठ नीले", r"ओठ निळे"],
    "confusion": [r"confus", r"disorient", r"very drowsy", r"not making sense", r"भ्रम", r"गोंधळ", r"होश नहीं"],
    "fainted": [r"faint", r"passed out", r"unconscious", r"blacked out", r"collapsed", r"बेहोश", r"बेशुद्ध", r"चक्कर (खा कर )?गिर",
                r"behosh", r"beshuddh"],
    "sudden_severe_headache": [r"(worst|sudden|severe|thunderclap) headache", r"headache.{0,20}(worst|sudden|severe)",
                               r"अचानक (तेज़|तेज) सिरदर्द", r"अचानक (तीव्र|खूप) डोकेदुखी"],
    "vision_loss": [r"(lost|loss of|can'?t see|blurred) (my )?(vision|sight)", r"सुझाई नहीं|दिखाई नहीं दे", r"दिसत नाही"],
    "vomiting_repeated": [r"(keep|keeps|repeated(ly)?|continuous(ly)?) vomit", r"vomit(ing|ed)? .{0,15}(times|again)",
                          r"बार.बार उल्टी", r"सतत उलट्या", r"baar baar ulti"],
}
COMPILED = {k: [re.compile(p, re.IGNORECASE) for p in v] for k, v in PATTERNS.items()}


def normalise(text):
    return unicodedata.normalize("NFC", text or "")


def detect(text):
    """Acute-symptom keys whose patterns occur in free text."""
    text = normalise(text)
    return sorted(k for k, patterns in COMPILED.items() if any(p.search(text) for p in patterns))


def flag(level, code, reason, action):
    return {"level": level, "code": code, "reason": reason, "action": action}


CALL = f"Call {EMERGENCY_NUMBER} or {AMBULANCE_NUMBER} now, or go to the nearest emergency department."
SAME_DAY = "See a doctor today. If it gets worse, call " + EMERGENCY_NUMBER + "."


def evaluate(acute, values, texts=()):
    """acute: set of checklist keys; values: measured {feature: float}; texts: patient statements."""
    found = set(acute)
    for t in texts:
        found |= set(detect(t))
    flags = []
    if found & {"face_droop", "arm_weakness", "speech_difficulty"}:
        flags.append(flag("emergency", "stroke_signs",
                          "Possible stroke signs (face, arm or speech). Every minute matters.", CALL))
    chest = "chest_pain_now" in found
    if chest and found & {"chest_pain_long", "sweating_nausea", "breathless_rest", "fainted"}:
        flags.append(flag("emergency", "cardiac_chest_pain",
                          "Chest pain with warning features that can signal a heart attack.", CALL))
    elif chest:
        flags.append(flag("urgent", "chest_pain",
                          "Chest pain needs prompt medical assessment.", SAME_DAY))
    if found & {"cannot_speak_sentences", "blue_lips"} or ("breathless_rest" in found and not chest):
        flags.append(flag("emergency", "severe_breathlessness",
                          "Severe breathlessness can be life-threatening (for example a severe asthma attack).", CALL))
    if found & {"fainted", "confusion"}:
        flags.append(flag("emergency", "altered_consciousness", "Fainting, collapse or new confusion.", CALL))
    if found & {"sudden_severe_headache", "vision_loss"}:
        flags.append(flag("emergency", "neurological", "Sudden severe headache or sudden vision loss.", CALL))

    sbp, dbp = values.get("sbp"), values.get("dbp")
    if (sbp or 0) >= 180 or (dbp or 0) >= 120:
        organ = found & {"chest_pain_now", "breathless_rest", "confusion", "sudden_severe_headache",
                         "vision_loss", "arm_weakness", "speech_difficulty"}
        if organ:
            flags.append(flag("emergency", "hypertensive_emergency",
                              "Blood pressure of 180/120 or higher with symptoms.", CALL))
        else:
            flags.append(flag("urgent", "severe_hypertension",
                              "Blood pressure of 180/120 or higher. Recheck after 5 minutes of rest.", SAME_DAY))
    glucose = values.get("glucose")
    if glucose is not None and glucose < 54:
        flags.append(flag("emergency" if found & {"confusion", "fainted"} else "urgent", "hypoglycaemia",
                          "Blood glucose below 54 mg/dL is dangerously low. Take sugar now if able.", CALL))
    if glucose is not None and glucose >= 300:
        level = "emergency" if found & {"vomiting_repeated", "confusion", "breathless_rest"} else "urgent"
        flags.append(flag(level, "hyperglycaemia",
                          "Blood glucose of 300 mg/dL or more" + (" with vomiting, confusion or breathlessness." if level == "emergency" else "."),
                          CALL if level == "emergency" else SAME_DAY))
    if (hb := values.get("hemoglobin")) is not None and hb < 7:
        flags.append(flag("urgent", "severe_anaemia", "Haemoglobin below 7 g/dL.", SAME_DAY))

    order = {"emergency": 2, "urgent": 1}
    level = max((order[f["level"]] for f in flags), default=0)
    return {"level": {2: "emergency", 1: "urgent", 0: "none"}[level],
            "flags": flags, "detected": sorted(found)}


def stricter(a, b):
    order = {"none": 0, "urgent": 1, "emergency": 2}
    return a if order[a] >= order[b] else b
