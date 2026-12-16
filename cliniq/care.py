"""What to do next: a fixed, rule-based care recommendation. No language model is involved.

Level (most urgent wins):
  emergency  red-flag emergency                      -> call 112 / 108, go to hospital now
  urgent     red-flag urgent or a critical lab value -> see a doctor today
  soon       a high lab value or a flagged screening -> book a doctor visit within 1-2 weeks
  recheck    only borderline values                  -> recheck in 3-6 months
  routine    nothing found                           -> yearly check-up
Specialists follow the conditions and values behind the recommendation.
"""

SPECIALIST = {
    "diabetes": "diabetologist", "hba1c": "diabetologist", "glucose": "diabetologist",
    "hypertension": "physician", "sbp": "physician", "dbp": "physician",
    "heart_disease": "cardiologist", "total_chol": "cardiologist", "hdl": "cardiologist", "triglycerides": "cardiologist",
    "stroke": "neurologist", "asthma": "pulmonologist", "eosinophils_pct": "pulmonologist",
    "creatinine": "nephrologist", "alt": "gastroenterologist",
    "hemoglobin": "physician", "uric_acid": "physician", "bmi": "physician", "waist_cm": "physician",
    "wbc": "physician", "platelets": "physician", "pulse": "physician",
}
ORDER = ["emergency", "urgent", "soon", "recheck", "routine"]


def recommend(safety, findings, assessment):
    level = "routine"
    reasons = []

    def raise_to(new):
        nonlocal level
        if ORDER.index(new) < ORDER.index(level):
            level = new

    if safety["level"] == "emergency":
        raise_to("emergency")
    elif safety["level"] == "urgent":
        raise_to("urgent")
    for f in findings:
        if f["level"] == "critical":
            raise_to("urgent")
            reasons.append(f["feature"])
        elif f["level"] in ("high", "low"):
            raise_to("soon")
            reasons.append(f["feature"])
        elif f["level"] == "borderline":
            raise_to("recheck")
            reasons.append(f["feature"])
    for c in assessment.get("conditions", []) if assessment.get("ready") else []:
        if c["status"] == "flagged":
            raise_to("soon")
            reasons.append(c["condition"])
    specialists = []
    if level == "emergency":
        specialists = ["emergency"]
    else:
        for r in reasons:
            s = SPECIALIST.get(r)
            if s and s not in specialists:
                specialists.append(s)
        if "physician" in specialists:  # a general physician first, then specialists
            specialists.remove("physician")
            specialists.insert(0, "physician")
        if not specialists:
            specialists = ["physician"]
    return {"level": level, "specialists": specialists[:3], "reasons": list(dict.fromkeys(reasons))}
