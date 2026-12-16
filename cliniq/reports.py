"""Lab report reading: deterministic text parsing first, vision model second.

Values are mapped onto ClinIQ features with unit conversion and range checks.
Every value keeps the exact report line it came from, as evidence.
"""
import base64
import io
import re

from .features import BY_KEY, FEATURES
from .llm import router
from .verifier import parse_json

# Unit conversions to the feature's unit.
CONVERT = {
    "glucose": {"mmol/l": 18.016},
    "total_chol": {"mmol/l": 38.67},
    "hdl": {"mmol/l": 38.67},
    "triglycerides": {"mmol/l": 88.57},
    "creatinine": {"µmol/l": 1 / 88.42, "umol/l": 1 / 88.42},
    "uric_acid": {"µmol/l": 1 / 59.48, "umol/l": 1 / 59.48},
    "hemoglobin": {"g/l": 0.1},
    "hba1c": {"mmol/mol": None},  # IFCC; converted below
    "wbc": {"/cumm": 0.001, "cells/cumm": 0.001, "/µl": 0.001, "/ul": 0.001, "/mm3": 0.001},
    "platelets": {"lakhs/cumm": 100.0, "lakh/cumm": 100.0, "/cumm": 0.001, "/µl": 0.001, "/ul": 0.001},
}
EXCLUDE = {
    "hdl": ("non-hdl", "non hdl", "ldl/hdl", "hdl ratio", "chol/hdl", "tc/hdl"),
    "total_chol": ("hdl", "ldl", "vldl", "ratio", "non-hdl"),
    "glucose": ("urine",),
    "hemoglobin": ("hba1c", "glycated", "glycosylated", "mch", "a1c", "mean corp"),
    "eosinophils": ("absolute", "aec"),
    "eosinophils_pct": ("absolute", "aec"),
    "wbc": ("urine",),
    "creatinine": ("clearance", "ratio", "urine"),
}
NUMBER = r"(\d+(?:\.\d+)?)"
LINE_VALUE = re.compile(r"[:\-\s]" + NUMBER + r"\s*([a-zµ/%³0-9\.\^×x ]{0,14})", re.IGNORECASE)


def text_from_pdf(data):
    import pdfplumber
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        return "\n".join((page.extract_text() or "") for page in pdf.pages[:10])


DECIMALS = {"glucose": 0, "total_chol": 0, "hdl": 0, "triglycerides": 0, "creatinine": 2, "uric_acid": 1,
            "hemoglobin": 1, "hba1c": 1, "wbc": 1, "platelets": 0}


def convert(key, value, unit):
    unit = (unit or "").strip().lower().replace(" ", "")
    if key == "hba1c" and "mmol/mol" in unit:
        return round(value / 10.929 + 2.15, 1)
    for u, factor in CONVERT.get(key, {}).items():
        if unit.startswith(u) and factor:
            return round(value * factor, DECIMALS.get(key, 2))
    return value


def plausible(key, value):
    f = BY_KEY[key]
    return f.low is None or f.low <= value <= f.high


def parse_text(text):
    """Find feature values in report text. Returns {key: {value, unit, line}}."""
    found = {}
    for raw in text.splitlines():
        line = " ".join(raw.split())
        low = line.lower()
        for f in FEATURES:
            if f.group != "labs" or f.key in found:
                continue
            alias = next((a for a in f.aliases if re.search(r"(?<![a-z])" + re.escape(a) + r"(?![a-z])", low)), None)
            if not alias or any(x in low for x in EXCLUDE.get(f.key, ())):
                continue
            after = line[low.index(alias) + len(alias):]
            m = LINE_VALUE.search(" " + after)
            if not m:
                continue
            value = convert(f.key, float(m.group(1)), m.group(2))
            if plausible(f.key, value):
                found[f.key] = {"value": value, "unit": f.unit, "line": line, "method": "text"}
    bp = re.search(r"(?:blood pressure|b\.?p\.?)\D{0,15}(\d{2,3})\s*/\s*(\d{2,3})", text, re.IGNORECASE)
    if bp:
        line = bp.group(0)
        found.setdefault("sbp", {"value": float(bp.group(1)), "unit": "mmHg", "line": line, "method": "text"})
        found.setdefault("dbp", {"value": float(bp.group(2)), "unit": "mmHg", "line": line, "method": "text"})
    return found


VISION_PROMPT = """You are reading a medical laboratory report image. List every test result you can read.
Return only JSON: {"results": [{"name": "<test name as printed>", "value": <number>, "unit": "<unit as printed>", "line": "<the printed row text>"}]}
Copy numbers exactly as printed. Do not guess unreadable values. Do not add interpretation."""


def read_image(data, mime):
    b64 = base64.b64encode(data).decode()
    reply = router.chat("vision", [{"role": "user", "content": [
        {"type": "text", "text": VISION_PROMPT},
        {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}}]}],
        max_tokens=1500, temperature=0, json_mode=True)
    rows = parse_json(reply["text"]).get("results", [])
    text = "\n".join(f"{r.get('name', '')}: {r.get('value', '')} {r.get('unit', '')}" for r in rows)
    found = parse_text(text)
    for item in found.values():
        item["method"] = f"vision:{reply['provider']}"
    return found, reply, text


def read(data, filename, mime):
    """Returns {"values", "text", "method", "model"}."""
    name = (filename or "").lower()
    if name.endswith(".pdf") or mime == "application/pdf":
        text = text_from_pdf(data)
        values = parse_text(text)
        if values:
            return {"values": values, "text": text, "method": "pdf-text", "model": None}
        raise ValueError("No recognised lab values in this PDF. If it is a scan, upload a photo instead.")
    if mime in ("image/jpeg", "image/png", "image/webp"):
        values, reply, text = read_image(data, mime)
        return {"values": values, "text": text, "method": "vision",
                "model": {"provider": reply["provider"], "model": reply["model"], "seconds": reply["seconds"]}}
    if name.endswith(".txt"):
        text = data.decode("utf-8", "replace")
        return {"values": parse_text(text), "text": text, "method": "text", "model": None}
    raise ValueError("Upload a PDF, JPG, PNG or WEBP lab report.")
