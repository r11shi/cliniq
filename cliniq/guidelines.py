"""Deterministic interpretation of measured values against published thresholds.

Each finding carries the guideline it comes from so the UI and the brief can cite it.
These thresholds describe the measurement; they are not a diagnosis.
"""
SOURCES = {
    "ADA": {"title": "American Diabetes Association, Standards of Care: Classification and Diagnosis of Diabetes",
            "url": "https://diabetesjournals.org/care/issue/48/Supplement_1"},
    "ACC/AHA": {"title": "2017 ACC/AHA Guideline for High Blood Pressure in Adults",
                "url": "https://www.ahajournals.org/doi/10.1161/HYP.0000000000000065"},
    "ICMR": {"title": "ICMR Guidelines for Management of Type 2 Diabetes",
             "url": "https://www.icmr.gov.in/guidelines"},
    "NCEP": {"title": "NCEP ATP III cholesterol classification",
             "url": "https://www.nhlbi.nih.gov/files/docs/guidelines/atglance.pdf"},
    "WHO-Hb": {"title": "WHO haemoglobin concentrations for the diagnosis of anaemia",
               "url": "https://www.who.int/publications/i/item/9789240088542"},
    "WHO-BMI-Asia": {"title": "WHO expert consultation: BMI for Asian populations (Lancet 2004)",
                     "url": "https://doi.org/10.1016/S0140-6736(03)15268-3"},
}


def finding(key, value, level, text, source):
    return {"feature": key, "value": value, "level": level, "text": text, "source": source}


def interpret(values, male=None):
    """values: {key: float}. Returns findings with level in normal|borderline|high|low|critical."""
    out = []
    v = values.get
    if (a1c := v("hba1c")) is not None:
        if a1c >= 6.5:
            out.append(finding("hba1c", a1c, "high", "HbA1c is in the diabetes range (6.5% or higher).", "ADA"))
        elif a1c >= 5.7:
            out.append(finding("hba1c", a1c, "borderline", "HbA1c is in the prediabetes range (5.7–6.4%).", "ADA"))
        else:
            out.append(finding("hba1c", a1c, "normal", "HbA1c is below the prediabetes range.", "ADA"))
    if (g := v("glucose")) is not None:
        if g < 54:
            out.append(finding("glucose", g, "critical", "Blood glucose is dangerously low (below 54 mg/dL).", "ADA"))
        elif g >= 300:
            out.append(finding("glucose", g, "critical", "Blood glucose is very high (300 mg/dL or more).", "ADA"))
        elif g >= 200:
            out.append(finding("glucose", g, "high",
                               "Glucose of 200 mg/dL or more is in the diabetes range if random and accompanied by symptoms.", "ADA"))
        elif g >= 126:
            out.append(finding("glucose", g, "high", "Glucose is 126 mg/dL or more: the diabetes range if this was a fasting sample.", "ADA"))
        elif g >= 100:
            out.append(finding("glucose", g, "borderline", "Glucose is 100–125 mg/dL: the prediabetes range if fasting.", "ADA"))
    sbp, dbp = v("sbp"), v("dbp")
    if sbp is not None or dbp is not None:
        s, d = sbp or 0, dbp or 0
        if s >= 180 or d >= 120:
            out.append(finding("sbp", sbp, "critical", "Blood pressure is 180/120 or higher: severe range.", "ACC/AHA"))
        elif s >= 140 or d >= 90:
            out.append(finding("sbp", sbp, "high", "Blood pressure is in the stage 2 hypertension range (140/90 or higher).", "ACC/AHA"))
        elif s >= 130 or d >= 80:
            out.append(finding("sbp", sbp, "high", "Blood pressure is in the stage 1 hypertension range (130–139 / 80–89).", "ACC/AHA"))
        elif s >= 120:
            out.append(finding("sbp", sbp, "borderline", "Systolic pressure is elevated (120–129).", "ACC/AHA"))
        else:
            out.append(finding("sbp", sbp, "normal", "Blood pressure is in the normal range.", "ACC/AHA"))
    if (tc := v("total_chol")) is not None:
        level = "high" if tc >= 240 else "borderline" if tc >= 200 else "normal"
        out.append(finding("total_chol", tc, level, {"high": "Total cholesterol is high (240 mg/dL or more).",
                   "borderline": "Total cholesterol is borderline high (200–239 mg/dL).",
                   "normal": "Total cholesterol is in the desirable range."}[level], "NCEP"))
    if (h := v("hdl")) is not None and h < 40:
        out.append(finding("hdl", h, "low", "HDL ('good') cholesterol is low (below 40 mg/dL).", "NCEP"))
    if (tg := v("triglycerides")) is not None and tg >= 150:
        out.append(finding("triglycerides", tg, "high" if tg >= 200 else "borderline",
                           "Triglycerides are raised (150 mg/dL or more).", "NCEP"))
    if (hb := v("hemoglobin")) is not None:
        limit = 13.0 if male == 1 else 12.0
        if hb < 8:
            out.append(finding("hemoglobin", hb, "critical", "Haemoglobin is below 8 g/dL: severe anaemia range.", "WHO-Hb"))
        elif hb < limit:
            out.append(finding("hemoglobin", hb, "low", f"Haemoglobin is below {limit:g} g/dL, consistent with anaemia.", "WHO-Hb"))
    if (b := v("bmi")) is not None:
        if b >= 27.5:
            out.append(finding("bmi", b, "high", "BMI is 27.5 or more: high-risk range for Asian adults.", "WHO-BMI-Asia"))
        elif b >= 23:
            out.append(finding("bmi", b, "borderline", "BMI is 23–27.4: increased-risk range for Asian adults.", "WHO-BMI-Asia"))
    return out
