"""Grounding verifier for model-written text.

The model receives numbered facts and must return sentences that each cite fact
IDs. A sentence is kept only if:
  1. it cites at least one fact, and every cited ID exists;
  2. every number in the sentence appears in a cited fact (or is a small count);
  3. it contains no medication dose and no definitive diagnosis wording.
Dropped sentences are counted, so the grounding rate can be reported.
"""
import json
import re

DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
NUMBER = re.compile(r"\d+(?:[.,]\d+)?")
DOSE = re.compile(r"\b\d+(?:\.\d+)?\s?(?:mg|mcg|µg|ml|units?|iu|टैबलेट|गोळ्या|tablets?)\b(?!\s*/)", re.IGNORECASE)
# Scripts that should never appear in English, Hindi or Marathi output (model glitches).
FOREIGN_SCRIPT = re.compile(r"[\u0400-\u04FF\u0600-\u06FF\u4E00-\u9FFF\u3040-\u30FF\u0E00-\u0E7F]")
INLINE_CITE = re.compile(r"\s*[\[(]\s*F\d+(?:\s*[,;]\s*F\d+)*\s*[\])]")
CERTAIN = re.compile(r"\byou (?:definitely |certainly )?have (?:diabetes|hypertension|asthma|heart disease|a stroke)\b"
                     r"|\bdiagnosed with\b|\bconfirms? (?:that )?you\b", re.IGNORECASE)


def numbers(text):
    return {float(n.replace(",", ".")) for n in NUMBER.findall((text or "").translate(DIGITS))}


def facts_block(facts):
    return "\n".join(f"[{f['id']}] {f['text']}" for f in facts)


def parse_json(raw):
    raw = (raw or "").strip()
    raw = re.sub(r"^```(?:json)?|```$", "", raw, flags=re.MULTILINE).strip()
    decoder = json.JSONDecoder()
    for i, ch in enumerate(raw):
        if ch == "{":
            try:
                value, _ = decoder.raw_decode(raw[i:])
                if isinstance(value, dict):
                    return value
            except json.JSONDecodeError:
                continue
    raise ValueError("no JSON object")


def close(a, b):
    return abs(a - b) <= max(0.051, abs(b) * 0.005)


def verify(sentences, facts, allow_small_counts=True):
    by_id = {f["id"]: f for f in facts}
    kept, dropped = [], []
    for s in sentences:
        raw = str(s.get("text", ""))
        cites = [c for c in s.get("cites", []) if isinstance(c, str)]
        cites += [c for c in re.findall(r"F\d+", " ".join(INLINE_CITE.findall(raw))) if c not in cites]
        text = INLINE_CITE.sub("", raw).strip()
        reason = None
        if not text:
            continue
        if not cites:
            reason = "no citation"
        elif any(c not in by_id for c in cites):
            reason = "unknown citation"
        elif FOREIGN_SCRIPT.search(text):
            reason = "unexpected script"
        elif DOSE.search(text.translate(DIGITS)):
            reason = "medication dose"
        elif CERTAIN.search(text):
            reason = "definitive diagnosis wording"
        else:
            allowed = set()
            for c in cites:
                allowed |= numbers(by_id[c]["text"])
            for n in numbers(text):
                if allow_small_counts and n.is_integer() and n <= 10:
                    continue
                if not any(close(n, a) for a in allowed):
                    reason = f"unsupported number {n:g}"
                    break
        if reason:
            dropped.append({"text": text, "cites": cites, "reason": reason})
        else:
            kept.append({"text": text, "cites": cites, "section": s.get("section")})
    total = len(kept) + len(dropped)
    return {"sentences": kept, "dropped": dropped,
            "grounding_rate": (len(kept) / total) if total else None}
