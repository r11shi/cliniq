"""Shared clinical feature schema.

The same definitions drive NHANES training, report extraction, intake questions
and the app's validation, so a value means the same thing everywhere.
"""
from dataclasses import dataclass, field

CONDITIONS = ["diabetes", "hypertension", "heart_disease", "stroke", "asthma"]

CONDITION_LABELS = {
    "diabetes": "Diabetes",
    "hypertension": "High blood pressure",
    "heart_disease": "Heart disease",
    "stroke": "Stroke (history)",
    "asthma": "Asthma",
}


@dataclass(frozen=True)
class Feature:
    key: str
    label: str
    group: str            # demographic | body | vitals | labs | history | symptoms
    kind: str             # number | binary
    unit: str = ""
    low: float | None = None   # plausible range used for validation
    high: float | None = None
    ref: tuple | None = None   # typical adult reference interval, for display only
    question: str | None = None  # asked in intake when kind == binary
    aliases: tuple = field(default_factory=tuple)  # names seen on lab reports


FEATURES = [
    Feature("age", "Age", "demographic", "number", "years", 18, 100),
    Feature("male", "Male sex", "demographic", "binary"),
    Feature("bmi", "Body mass index", "body", "number", "kg/m²", 12, 80, (18.5, 24.9)),
    Feature("waist_cm", "Waist circumference", "body", "number", "cm", 40, 200),
    Feature("sbp", "Systolic blood pressure", "vitals", "number", "mmHg", 70, 260, (90, 119),
            aliases=("systolic", "sbp")),
    Feature("dbp", "Diastolic blood pressure", "vitals", "number", "mmHg", 30, 160, (60, 79),
            aliases=("diastolic", "dbp")),
    Feature("pulse", "Pulse", "vitals", "number", "beats/min", 30, 200, (60, 100),
            aliases=("pulse", "heart rate")),
    Feature("hba1c", "HbA1c", "labs", "number", "%", 3, 20, (4.0, 5.6),
            aliases=("hba1c", "glycated haemoglobin", "glycosylated hemoglobin", "a1c")),
    Feature("glucose", "Blood glucose", "labs", "number", "mg/dL", 30, 700, (70, 99),
            aliases=("glucose", "blood sugar", "fbs", "rbs", "ppbs")),
    Feature("total_chol", "Total cholesterol", "labs", "number", "mg/dL", 60, 600, (0, 199),
            aliases=("total cholesterol", "cholesterol")),
    Feature("hdl", "HDL cholesterol", "labs", "number", "mg/dL", 5, 200, (40, 100),
            aliases=("hdl",)),
    Feature("triglycerides", "Triglycerides", "labs", "number", "mg/dL", 10, 3000, (0, 149),
            aliases=("triglycerides", "tg")),
    Feature("creatinine", "Creatinine", "labs", "number", "mg/dL", 0.1, 20, (0.6, 1.3),
            aliases=("creatinine", "s. creatinine")),
    Feature("uric_acid", "Uric acid", "labs", "number", "mg/dL", 0.5, 20, (3.4, 7.0),
            aliases=("uric acid",)),
    Feature("alt", "ALT (SGPT)", "labs", "number", "U/L", 1, 2000, (7, 55),
            aliases=("alt", "sgpt")),
    Feature("hemoglobin", "Haemoglobin", "labs", "number", "g/dL", 3, 25, (12, 17.5),
            aliases=("haemoglobin", "hemoglobin", "hb")),
    Feature("wbc", "White blood cells", "labs", "number", "×10³/µL", 0.5, 100, (4.0, 11.0),
            aliases=("wbc", "total leucocyte count", "tlc", "total wbc count")),
    Feature("eosinophils_pct", "Eosinophils", "labs", "number", "%", 0, 60, (1, 6),
            aliases=("eosinophils",)),
    Feature("platelets", "Platelets", "labs", "number", "×10³/µL", 5, 1500, (150, 450),
            aliases=("platelet count", "platelets")),
    Feature("smoker_ever", "Has smoked 100+ cigarettes", "history", "binary",
            question="Have you smoked at least 100 cigarettes (or bidis) in your life?"),
    Feature("smoker_now", "Smokes now", "history", "binary",
            question="Do you smoke now?"),
    Feature("family_diabetes", "Family history of diabetes", "history", "binary",
            question="Has a parent, brother or sister had diabetes?"),
    Feature("family_heart", "Family history of early heart attack", "history", "binary",
            question="Has a parent, brother or sister had a heart attack or angina before age 50?"),
    Feature("family_asthma", "Family history of asthma", "history", "binary",
            question="Has a parent, brother or sister had asthma?"),
    Feature("chest_pain", "Chest pain or discomfort", "symptoms", "binary",
            question="Have you ever had pain or discomfort in your chest?"),
    Feature("chest_pain_exertion", "Chest pain when hurrying or walking uphill", "symptoms", "binary",
            question="Do you get chest pain or discomfort when you walk uphill or hurry?"),
    Feature("chest_pain_relieved_rest", "Chest pain goes away with rest", "symptoms", "binary",
            question="When you stand still, does the chest pain go away within 10 minutes?"),
    Feature("severe_chest_pain", "Past severe chest pain lasting 30+ minutes", "symptoms", "binary",
            question="Have you ever had severe chest pain that lasted half an hour or more?"),
    Feature("dyspnea_exertion", "Breathless when hurrying or on a slight hill", "symptoms", "binary",
            question="Do you get short of breath when hurrying on level ground or walking up a slight hill?"),
]

BY_KEY = {f.key: f for f in FEATURES}
FEATURE_KEYS = [f.key for f in FEATURES]
QUESTION_KEYS = [f.key for f in FEATURES if f.question]
GROUPS = sorted({f.group for f in FEATURES})
