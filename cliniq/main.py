"""ClinIQ API: multilingual lab-report interpretation, chronic-disease risk screening and health record.

Patients (or a health worker with them) add a lab report, describe symptoms in
English, Hindi or Marathi and answer adaptive questions. The engine returns
red flags, guideline findings and calibrated estimates; language models only
read input and write grounded text. Doctors open a shared brief.
"""
import contextvars
import datetime as dt
import json
import os
import secrets
import threading
import time
from collections import defaultdict
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import agent, auth, care, guidelines, i18n, redflags, reports, risk
from .features import BY_KEY, CONDITION_LABELS, FEATURES
from .llm import router
from .store import Store

ROOT = Path(__file__).resolve().parents[1]
STATIC = Path(os.getenv("STATIC_DIR", ROOT / "frontend" / "out"))
EVIDENCE = ROOT / "evaluation"

app = FastAPI(title="ClinIQ", docs_url="/api/docs", openapi_url="/api/openapi.json")
origins = [o for o in os.getenv("FRONTEND_ORIGINS", "").split(",") if o]
if origins:
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])

_store = None
_hits_lock = threading.Lock()


def store():
    global _store
    if _store is None:
        _store = Store()
        router.usage_get = _store.count  # persist model counters across restarts
        router.usage_add = _store.bump
    return _store


CURRENT_USER = contextvars.ContextVar("current_user", default=None)


@app.middleware("http")
async def headers(request: Request, call_next):
    bearer = request.headers.get("authorization", "")
    CURRENT_USER.set(auth.read_token(bearer[7:]) if bearer.lower().startswith("bearer ") else None)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


AI_PER_DAY = int(os.getenv("AI_CALLS_PER_DAY", "40"))


def client_key(request: Request):
    if CURRENT_USER.get():
        return "user:" + CURRENT_USER.get()
    return "ip:" + request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0].strip()


def throttle(request: Request):
    """Spend one unit of this person's daily AI allowance. When it is used up the caller falls back
    to the rule-based reply (router.NoModel), so the person still gets an answer."""
    key = f"client:{router.quota_day()}:{client_key(request)}"
    if store().count(key) >= AI_PER_DAY:
        raise router.NoModel("daily AI allowance used")
    store().bump(key)


def now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def load(sid, via_share=False):
    state = store().get(sid)
    if not state:
        raise HTTPException(404, "Session not found or expired.")
    owner = store().owner(sid)
    if owner and owner != CURRENT_USER.get() and not via_share:
        # Linked to an account: only that account may open it (shared briefs use their own token).
        raise HTTPException(404, "Session not found or expired.")
    return state


def add_evidence(state, kind, text, source):
    eid = f"E{len(state['evidence']) + 1}"
    state["evidence"].append({"id": eid, "kind": kind, "text": text, "source": source, "at": now()})
    return eid


def set_value(state, key, value, source, evidence):
    state["values"][key] = {"value": value, "source": source, "evidence": evidence}


def plain_values(state):
    return {k: v["value"] for k, v in state["values"].items()}


def view(state):
    """Everything the UI needs, recomputed from the state on every request."""
    values = plain_values(state)
    lang = state["language"]
    safety = redflags.evaluate(set(state["acute"]), values, state["texts"])
    findings = guidelines.interpret(values, values.get("male"))
    assessment = risk.assess(values)
    questions = []
    if assessment["ready"]:
        for q in risk.next_questions(values, state["asked"], limit=3):
            q["text"] = i18n.question(q["key"], q["question"], lang)
            questions.append(q)
    for f in safety["flags"]:
        f["headline"] = i18n.FLAG_TEXT[f["level"]][lang]
        f["action_local"] = i18n.FLAG_TEXT["call" if f["level"] == "emergency" else "same_day"][lang]
    return {
        "id": state["id"], "language": lang, "mode": state["mode"], "created": state["created"],
        "values": state["values"], "evidence": state["evidence"], "symptoms": state["symptoms"],
        "complaint": state.get("complaint"), "complaint_en": state.get("complaint_en"),
        "acute": state["acute"], "safety": safety, "findings": findings, "assessment": assessment,
        "questions": questions, "asked": state["asked"], "summary": state.get("summary"),
        "brief": state.get("brief"), "notes": state.get("notes", []), "pending_report": state.get("pending_report"),
        "uncertainty_bits": risk.bits(risk.total_entropy(values)) if assessment["ready"] else None,
        "care": care.recommend(safety, findings, assessment),
    }


class NewSession(BaseModel):
    language: Literal["en", "hi", "mr"] = "en"
    mode: Literal["patient", "doctor"] = "patient"


class Profile(BaseModel):
    age: float | None = Field(None, ge=18, le=100)
    male: bool | None = None
    height_cm: float | None = Field(None, ge=100, le=230)
    weight_kg: float | None = Field(None, ge=25, le=300)
    values: dict[str, float] = {}
    language: Literal["en", "hi", "mr"] | None = None


class Message(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class Acute(BaseModel):
    keys: list[str]


class Answer(BaseModel):
    key: str
    answer: bool | None  # None = prefer not to say


class Confirm(BaseModel):
    values: dict[str, float]


class Note(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    author: str = Field("Clinician", max_length=80)


@app.get("/api/health")
def health():
    return {"ok": True, "models": router.status(), "risk_model": risk.ARTIFACT.exists()}


@app.get("/api/meta")
def meta():
    return {
        "languages": i18n.LANGUAGES,
        "features": [{"key": f.key, "label": f.label, "group": f.group, "kind": f.kind, "unit": f.unit,
                      "low": f.low, "high": f.high, "ref": f.ref} for f in FEATURES],
        "acute": [{"key": k, "en": v, "hi": i18n.ACUTE[k]["hi"], "mr": i18n.ACUTE[k]["mr"]}
                  for k, v in redflags.ACUTE.items()],
        "conditions": CONDITION_LABELS, "guidelines": guidelines.SOURCES,
    }


@app.post("/api/sessions", status_code=201)
def create(body: NewSession):
    state = {"id": secrets.token_urlsafe(18), "created": now(), "language": body.language, "mode": body.mode,
             "values": {}, "evidence": [], "acute": [], "texts": [], "symptoms": [], "asked": [], "notes": [],
             "log": []}
    store().put(state)
    if CURRENT_USER.get():
        store().own(state["id"], CURRENT_USER.get())
    return view(state)


@app.get("/api/sessions/{sid}")
def get_session(sid: str):
    return view(load(sid))


@app.delete("/api/sessions/{sid}")
def delete_session(sid: str):
    load(sid)
    store().delete(sid)
    return {"deleted": True}


@app.post("/api/sessions/{sid}/profile")
def profile(sid: str, body: Profile):
    state = load(sid)
    if body.language:
        state["language"] = body.language
    entered = {}
    if body.age is not None:
        entered["age"] = body.age
    if body.male is not None:
        entered["male"] = 1.0 if body.male else 0.0
    if body.height_cm and body.weight_kg:
        entered["bmi"] = round(body.weight_kg / (body.height_cm / 100) ** 2, 1)
    for key, value in body.values.items():
        f = BY_KEY.get(key)
        if not f or (f.low is not None and not f.low <= value <= f.high):
            raise HTTPException(422, f"{f.label if f else key} is outside the accepted range.")
        entered[key] = value
    source = "clinician" if state["mode"] == "doctor" else "patient"
    for key, value in entered.items():
        eid = add_evidence(state, "entry", f"{BY_KEY[key].label}: {value:g} {BY_KEY[key].unit}".strip(), source)
        set_value(state, key, value, source, eid)
    state["summary"] = state["brief"] = None
    store().put(state)
    return view(state)


@app.post("/api/sessions/{sid}/acute")
def acute(sid: str, body: Acute):
    state = load(sid)
    state["acute"] = sorted({k for k in body.keys if k in redflags.ACUTE})
    if state["acute"]:
        add_evidence(state, "checklist", "Current symptoms ticked: " + ", ".join(redflags.ACUTE[k] for k in state["acute"]), "patient")
    store().put(state)
    return view(state)


@app.post("/api/sessions/{sid}/answer")
def answer(sid: str, body: Answer):
    state = load(sid)
    f = BY_KEY.get(body.key)
    if not f or not f.question:
        raise HTTPException(422, "Unknown question.")
    if body.key not in state["asked"]:
        state["asked"].append(body.key)
    if body.answer is not None:
        before = plain_values(state)
        after = risk.apply_answer(before, body.key, body.answer)
        eid = add_evidence(state, "answer", f"{f.question} → {'Yes' if body.answer else 'No'}", "patient")
        for key, value in after.items():
            if key not in before:
                set_value(state, key, value, "patient", eid)
    state["summary"] = state["brief"] = None
    store().put(state)
    return view(state)


@app.post("/api/sessions/{sid}/message")
def message(sid: str, body: Message, request: Request):
    """Free-text symptoms. Red flags are checked on the raw words before any model runs."""
    state = load(sid)
    state["texts"].append(body.text)
    eid = add_evidence(state, "statement", body.text, "patient")
    state["complaint"] = body.text if not state.get("complaint") else state["complaint"] + "\n" + body.text
    note = None
    try:
        throttle(request)
        parsed = agent.understand(body.text, state["language"])
        state["complaint_en"] = ((state.get("complaint_en") or "") + " " + parsed["english"]).strip()
        for key, value in parsed["values"].items():
            set_value(state, key, value, "patient", eid)
        for key, value in parsed["answers"].items():
            if key not in state["values"]:
                set_value(state, key, 1.0 if value else 0.0, "patient", eid)
                if key not in state["asked"]:
                    state["asked"].append(key)
        state["symptoms"] = list(dict.fromkeys(state["symptoms"] + parsed["symptoms"]))
        state["acute"] = sorted(set(state["acute"]) | set(parsed["acute"]))
        state["log"].append({"step": "understand", **parsed["model"]})
        understood = {k: parsed[k] for k in ("values", "answers", "acute", "symptoms", "duration", "english")}
    except (router.NoModel, ValueError, json.JSONDecodeError, HTTPException) as error:
        # No AI: still read any numbers with the report parser, so the user gets a useful reply.
        values = {k: v["value"] for k, v in reports.parse_text(body.text).items()}
        for key, value in values.items():
            set_value(state, key, value, "patient", eid)
        understood = {"values": values, "answers": {}, "acute": [], "symptoms": [], "duration": None, "english": body.text}
        state["log"].append({"step": "understand", "error": str(error)[:200], "fallback": "parser"})
    state["summary"] = state["brief"] = None
    store().put(state)
    out = view(state)
    out["understood"] = understood
    out["note"] = note
    return out


@app.post("/api/sessions/{sid}/report")
async def upload_report(sid: str, request: Request, file: UploadFile = File(...)):
    state = load(sid)
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(413, "File is larger than 8 MB.")
    try:
        if not (file.filename or "").lower().endswith((".pdf", ".txt")):
            throttle(request)
        result = reports.read(data, file.filename, file.content_type)
    except router.NoModel:
        raise HTTPException(503, "Photo reading needs an AI model that is unavailable right now. Upload a PDF or type the values.")
    except ValueError as error:
        raise HTTPException(422, str(error))
    state["pending_report"] = {"filename": file.filename, "method": result["method"], "model": result["model"],
                               "values": result["values"]}
    store().put(state)
    return view(state)


@app.post("/api/sessions/{sid}/report/confirm")
def confirm_report(sid: str, body: Confirm):
    state = load(sid)
    pending = (state.get("pending_report") or {}).get("values", {})
    for key, value in body.values.items():
        f = BY_KEY.get(key)
        if not f or (f.low is not None and not f.low <= value <= f.high):
            raise HTTPException(422, f"{key} is outside the accepted range.")
        line = pending.get(key, {}).get("line")
        edited = key not in pending or abs(pending[key]["value"] - value) > 1e-9
        text = f"{f.label}: {value:g} {f.unit}" + (f" — report line: \"{line}\"" if line else "") + (" (corrected by user)" if edited and line else "")
        eid = add_evidence(state, "report", text, "report")
        set_value(state, key, value, "report", eid)
    state["pending_report"] = None
    state["summary"] = state["brief"] = None
    store().put(state)
    return view(state)


def facts_for(state):
    values = plain_values(state)
    safety = redflags.evaluate(set(state["acute"]), values, state["texts"])
    return agent.build_facts(state, risk.assess(values), guidelines.interpret(values, values.get("male")), safety)


@app.post("/api/sessions/{sid}/summary")
def summary(sid: str, request: Request):
    state = load(sid)
    facts = facts_for(state)
    try:
        throttle(request)
        result = agent.patient_summary(facts, state["language"])
    except router.NoModel:
        result = agent.facts_fallback(facts)
    state["summary"] = {**result, "facts": facts, "at": now()}
    store().put(state)
    return view(state)


@app.post("/api/sessions/{sid}/brief")
def brief(sid: str, request: Request):
    state = load(sid)
    facts = facts_for(state)
    try:
        throttle(request)
        result = agent.doctor_brief(facts)
    except router.NoModel:
        result = agent.facts_fallback(facts, sections=True)
    state["brief"] = {**result, "facts": facts, "at": now()}
    store().put(state)
    return view(state)


class Question(BaseModel):
    text: str = Field(min_length=1, max_length=600)


@app.post("/api/sessions/{sid}/ask")
def ask(sid: str, body: Question, request: Request):
    """A question after the check-up, answered from this person's facts plus cited general knowledge."""
    state = load(sid)
    values = plain_values(state)
    safety = redflags.evaluate(set(state["acute"]), values, state["texts"] + [body.text])
    facts = facts_for(state)
    try:
        throttle(request)
        result = agent.answer_question(facts, body.text, state["language"])
    except router.NoModel:
        result = {"sentences": [{"text": i18n.BUSY[state["language"]], "cites": []}], "dropped": [], "grounding_rate": None,
                  "model": {"provider": "rules", "model": "none", "seconds": 0}}
    state.setdefault("qa", []).append({"q": body.text, "a": result, "at": now()})
    if safety["level"] != "none" and set(redflags.detect(body.text)) - set(state["acute"]):
        state["texts"].append(body.text)
    store().put(state)
    return {"answer": {**result, "facts": facts + [{"id": "G", "text": "General health education", "source": "model knowledge"}]},
            "safety": view(state)["safety"]}


@app.post("/api/sessions/{sid}/share")
def share(sid: str):
    state = load(sid)
    token = secrets.token_urlsafe(12)
    store().share(token, state["id"])
    return {"token": token}


@app.get("/api/shared/{token}")
def shared(token: str):
    sid = store().shared(token)
    if not sid:
        raise HTTPException(404, "This shared brief does not exist or has been removed.")
    out = view(load(sid, via_share=True))
    out["id"] = None
    out["shared"] = True
    return out


@app.post("/api/shared/{token}/note")
def shared_note(token: str, body: Note):
    sid = store().shared(token)
    if not sid:
        raise HTTPException(404, "Not found.")
    state = load(sid, via_share=True)
    state.setdefault("notes", []).append({"author": body.author, "text": body.text, "at": now()})
    store().put(state)
    return {"notes": state["notes"]}


class Register(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    email: str = Field(min_length=3, max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=200)


class Login(BaseModel):
    email: str = Field(max_length=120)
    password: str = Field(max_length=200)


_auth_hits = defaultdict(list)


def auth_throttle(request: Request):
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0]
    t = time.time()
    with _hits_lock:
        hits = [x for x in _auth_hits[ip] if x > t - 900]
        if len(hits) >= 20:
            raise HTTPException(429, "Too many sign-in attempts. Try again in 15 minutes.")
        _auth_hits[ip] = hits + [t]


def me_or_401():
    user = store().user(CURRENT_USER.get()) if CURRENT_USER.get() else None
    if not user:
        raise HTTPException(401, "Please sign in.")
    return user


@app.post("/api/auth/register", status_code=201)
def register(body: Register, request: Request):
    auth_throttle(request)
    uid = secrets.token_urlsafe(12)
    email = body.email.strip().lower()
    if not store().add_user(uid, email, body.name.strip(), auth.hash_password(body.password)):
        raise HTTPException(409, "An account with this email already exists. Sign in instead.")
    return {"token": auth.make_token(uid), "user": {"id": uid, "email": email, "name": body.name.strip()}}


@app.post("/api/auth/login")
def login(body: Login, request: Request):
    auth_throttle(request)
    user = store().user_by_email(body.email.strip().lower())
    if not user or not auth.check_password(body.password, user["password"]):
        raise HTTPException(401, "Wrong email or password.")
    return {"token": auth.make_token(user["id"]), "user": {k: user[k] for k in ("id", "email", "name")}}


@app.get("/api/auth/me")
def whoami():
    return me_or_401()


@app.post("/api/sessions/{sid}/claim")
def claim(sid: str):
    """Link a guest check-up to the signed-in account (e.g. after signing in mid-way)."""
    user = me_or_401()
    load(sid)
    store().own(sid, user["id"])
    return {"claimed": True}


RECORD_KEYS = ["hba1c", "glucose", "sbp", "dbp", "total_chol", "hdl", "triglycerides", "bmi", "hemoglobin", "creatinine"]


def record(sid, state):
    """One health-record entry: date, key values, guideline flags and screening results."""
    values = plain_values(state)
    out = {"id": sid, "created": state["created"], "title": (state.get("texts") or [""])[0][:80],
           "safety": redflags.evaluate(set(state["acute"]), values, state["texts"])["level"],
           "values": {k: values[k] for k in RECORD_KEYS if k in values},
           "findings": [f for f in guidelines.interpret(values, values.get("male")) if f.get("level") != "normal"][:4],
           "screening": [], "care": None}
    result = risk.assess(values)
    if result.get("ready"):
        out["screening"] = [{"condition": c["condition"], "status": c["status"], "probability": c["probability"]}
                            for c in result.get("conditions", [])]
    safety = redflags.evaluate(set(state["acute"]), values, state["texts"])
    out["care"] = care.recommend(safety, guidelines.interpret(values, values.get("male")), result)["level"]
    return out


@app.get("/api/me/sessions")
def my_sessions():
    user = me_or_401()
    out = []
    for sid in store().owned(user["id"])[:50]:
        state = store().get(sid)
        if state:
            out.append(record(sid, state))
    return out


class RecordIds(BaseModel):
    ids: list[str] = Field(max_length=50)


@app.post("/api/records")
def records(body: RecordIds):
    """Record entries for a guest's check-ups on this device (each still needs access rights)."""
    out = []
    for sid in body.ids:
        try:
            out.append(record(sid, load(sid)))
        except HTTPException:
            continue
    return out


@app.get("/api/usage")
def usage(request: Request):
    """This person's AI allowance for today, plus each model's count against its daily cap."""
    day = router.quota_day()
    return {"used": store().count(f"client:{day}:{client_key(request)}"), "limit": AI_PER_DAY,
            "resets": "midnight Pacific time", "models": router.status()}


@app.get("/api/evidence")
def evidence():
    """All published evaluation results, read from the evaluation folder."""
    out = {}
    for path in sorted(EVIDENCE.rglob("*.json")):
        try:
            out[str(path.relative_to(EVIDENCE))] = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
    return out


@app.exception_handler(HTTPException)
async def http_error(_request, error):
    return JSONResponse({"detail": error.detail}, error.status_code)


if STATIC.exists():
    app.mount("/_next", StaticFiles(directory=STATIC / "_next"), name="next")

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def frontend(path: str):
        for candidate in (STATIC / path, STATIC / f"{path}.html", STATIC / path / "index.html"):
            if candidate.is_file() and STATIC in candidate.resolve().parents:
                return FileResponse(candidate)
        return FileResponse(STATIC / "index.html")
