"""ClinIQ application. Patient data and model requests are scoped server-side."""
import datetime as dt
import hashlib
import hmac
import os
import re
import secrets
import threading
import time
from collections import OrderedDict
from contextlib import asynccontextmanager
from functools import lru_cache
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from buddy import bp_draft, choose_local, execute, plan_input, safety, valid_plan
from clinical import Checkin, evidence, handoff, research, survey_results, verify_agenda
from records import Database, digest
from topic_model import topic_suggestion

@asynccontextmanager
async def lifespan(_app):
    database()
    yield

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
COOKIE = "cliniq_session"
SESSION_AGE = 12 * 3600
SECURE = bool(os.getenv("RENDER") or os.getenv("CLINIQ_HTTPS"))
MODEL_LOCK = threading.Lock()
LIMIT_LOCK = threading.Lock()
attempts = OrderedDict()

@lru_cache(maxsize=1)
def database():
    return Database()

def reject(code, message):
    raise HTTPException(code, message)

def now():
    return dt.datetime.now(dt.timezone.utc).isoformat()

@app.middleware("http")
async def guard(request, call_next):
    if request.method == "POST":
        origin = request.headers.get("origin")
        expected = ("https" if SECURE else request.url.scheme) + "://" + request.headers.get("host","")
        if origin and not hmac.compare_digest(origin,expected):
            return JSONResponse({"detail":"Invalid origin."},403)
        if request.headers.get("content-type","").split(";")[0] != "application/json":
            return JSONResponse({"detail":"JSON required."},415)
        size = request.headers.get("content-length","")
        if not size.isdecimal() or not 0 < int(size) <= 32768:
            return JSONResponse({"detail":"Invalid request size."},413)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Content-Security-Policy"] = "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response

@app.exception_handler(RequestValidationError)
async def invalid_input(_request, _error):
    return JSONResponse({"detail":"Review the required fields, date, measurements, or units."},422)

def throttle(key, maximum, window=600):
    current = time.monotonic()
    with LIMIT_LOCK:
        start, count = attempts.get(key,(current,0))
        if current-start>=window:
            start,count=current,0
        if count>=maximum:
            reject(429,"Try again later.")
        attempts[key] = (start,count+1)
        attempts.move_to_end(key)
        if len(attempts)>2048:
            attempts.popitem(last=False)

class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=12,max_length=128)
    invite: str = Field(default="",max_length=128)

class Share(BaseModel):
    email: str = Field(max_length=254)

class Feedback(BaseModel):
    text: str = Field(min_length=1,max_length=1600)

class Consent(BaseModel):
    consent: bool = False

def clean_email(email):
    email=email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",email):
        reject(422,"Enter a valid email.")
    return email

def password_hash(password,salt):
    return hashlib.scrypt(password.encode(),salt=salt,n=2**15,r=8,p=1,maxmem=64*1024**2).hex()

def token_cookie(response, token):
    response.set_cookie(COOKIE,token,httponly=True,secure=SECURE,samesite="strict",max_age=SESSION_AGE)

def start_session(query, response, email):
    token=secrets.token_urlsafe(32)
    query("DELETE FROM sessions WHERE expiry<=?",(int(time.time()),))
    query("INSERT INTO sessions VALUES (?,?,?)",(digest(token),email,int(time.time())+SESSION_AGE))
    token_cookie(response,token)

def actor(request: Request):
    token=request.cookies.get(COOKIE,"")
    if len(token)!=43:
        reject(401,"Sign in to continue.")
    with database().connect() as query:
        row = query("SELECT a.email,a.role FROM accounts a JOIN sessions s ON a.email=s.email WHERE s.digest=? AND s.expiry>?",
                    (digest(token),int(time.time()))).fetchone()
    if row is None:
        reject(401,"Sign in to continue.")
    return dict(row)

def patient(user):
    if user["role"]!="patient":
        reject(403,"Patient action required.")
    return user["email"]

def clinician(user):
    if user["role"]!="clinician":
        reject(403,"Clinician action required.")
    return user["email"]

@app.get("/api/health")
def health():
    with database().connect() as query:
        query("SELECT 1")
    return {"ok":True}

@app.get("/api/me")
def me(user=Depends(actor)):
    return user

@app.post("/api/signup",status_code=201)
def signup(body: Credentials,request: Request,response: Response):
    email=clean_email(body.email)
    throttle(("signup",request.client.host),12)
    salt=secrets.token_bytes(16)
    stored=salt.hex()+":"+password_hash(body.password,salt)
    with database().connect() as query:
        invited=query("SELECT digest FROM invites WHERE email=?",(email,)).fetchone()
        if invited and not hmac.compare_digest(invited["digest"],digest(body.invite)):
            reject(403,"A valid invitation is required for this account.")
        if body.invite and not invited:
            reject(403,"Invalid invitation.")
        role="clinician" if invited else "patient"
        added=query("INSERT INTO accounts VALUES (?,?,?) ON CONFLICT DO NOTHING",(email,stored,role))
        if added.rowcount!=1:
            reject(409,"This account already exists.")
        if invited:
            query("DELETE FROM invites WHERE email=?",(email,))
        start_session(query,response,email)
    return dict(email=email,role=role)

@app.post("/api/login")
def login(body: Credentials,request: Request,response: Response):
    email=clean_email(body.email)
    throttle(("login",request.client.host),24)
    throttle(("email",email),8)
    with database().connect() as query:
        account=query("SELECT password,role FROM accounts WHERE email=?",(email,)).fetchone()
        salt,expected=account["password"].split(":") if account else ("00"*16,"")
        if not hmac.compare_digest(password_hash(body.password,bytes.fromhex(salt)),expected):
            reject(401,"Invalid credentials.")
        start_session(query,response,email)
    return dict(email=email,role=account["role"])

@app.post("/api/logout")
def logout(request: Request,response: Response,user=Depends(actor)):
    with database().connect() as query:
        query("DELETE FROM sessions WHERE digest=?",(digest(request.cookies[COOKIE]),))
    response.delete_cookie(COOKIE,secure=SECURE,samesite="strict")
    return {"ok":True}

@app.get("/api/timeline")
def timeline(user=Depends(actor)):
    owner=patient(user)
    with database().connect() as query:
        return database().timeline(query,owner)

@app.post("/api/checkins",status_code=201)
def checkin(body: Checkin,user=Depends(actor)):
    owner=patient(user)
    if body.urgent:
        reject(409,"Call local emergency services for urgent symptoms.")
    record=body.model_dump(mode="json",exclude={"urgent"})
    record["note"]=record["note"].strip()
    id=secrets.token_hex(12)
    with database().connect() as query:
        query("INSERT INTO checkins VALUES (?,?,?,?)",(id,owner,now(),database().encrypt(record)))
    return dict(id=id)

@app.post("/api/checkins/{id}/delete")
def delete_checkin(id: str,user=Depends(actor)):
    owner=patient(user)
    with database().connect() as query:
        if query("DELETE FROM checkins WHERE id=? AND patient=?",(id,owner)).rowcount!=1:
            reject(404,"Check-in unavailable.")
    return {"ok":True}

@app.get("/api/shares")
def shares(user=Depends(actor)):
    owner=patient(user)
    with database().connect() as query:
        return [row["clinician"] for row in query("SELECT clinician FROM grants WHERE patient=? ORDER BY clinician",(owner,))]

@app.post("/api/shares")
def share(body: Share,user=Depends(actor)):
    owner=patient(user)
    email=clean_email(body.email)
    with database().connect() as query:
        row=query("SELECT 1 FROM accounts WHERE email=? AND role='clinician'",(email,)).fetchone()
        if row is None:
            reject(404,"Invited clinician account unavailable.")
        query("INSERT INTO grants VALUES (?,?) ON CONFLICT DO NOTHING",(owner,email))
    return {"ok":True}

@app.post("/api/revoke")
def revoke(body: Share,user=Depends(actor)):
    with database().connect() as query:
        query("DELETE FROM grants WHERE patient=? AND clinician=?",(patient(user),clean_email(body.email)))
    return {"ok":True}

@app.get("/api/panel")
def panel(user=Depends(actor)):
    with database().connect() as query:
        return [row["patient"] for row in query("SELECT patient FROM grants WHERE clinician=? ORDER BY patient",(clinician(user),))]

@app.get("/api/patient")
def patient_timeline(email: str,user=Depends(actor)):
    reviewer=clinician(user)
    with database().connect() as query:
        if query("SELECT 1 FROM grants WHERE patient=? AND clinician=?",(email,reviewer)).fetchone() is None:
            reject(404,"Shared timeline unavailable.")
        return database().timeline(query,email)

def visible_checkin(query, id, user):
    sql = """SELECT c.* FROM checkins c WHERE c.id=? AND (c.patient=? OR EXISTS (
             SELECT 1 FROM grants WHERE patient=c.patient AND clinician=?))"""
    row=query(sql,(id,user["email"],user["email"])).fetchone()
    if not row:
        reject(404,"Check-in unavailable.")
    return row

@app.get("/api/checkins/{id}/brief")
def brief(id: str,user=Depends(actor)):
    with database().connect() as query:
        row=visible_checkin(query,id,user)
        current=dict(id=id,created=row["created"],**database().decrypt(row["payload"]))
        history=database().timeline(query,row["patient"],50)
    result=handoff(current,history)
    if user["role"]=="clinician":
        result["research"]=research(current)
        result["survey"]=survey_results(current["topic"])
    return result

@app.post("/api/checkins/{id}/feedback",status_code=201)
def feedback(id: str,body: Feedback,user=Depends(actor)):
    reviewer=clinician(user)
    text=body.text.strip()
    if not text:
        reject(422,"Enter a discussion note.")
    with database().connect() as query:
        result=query("""INSERT INTO reviews (id,checkin,clinician,created,body)
                  SELECT ?,c.id,?,?,? FROM checkins c JOIN grants g ON c.patient=g.patient
                  WHERE c.id=? AND g.clinician=?""",
                  (secrets.token_hex(12),reviewer,now(),database().encrypt(text),id,reviewer))
        if result.rowcount!=1:
            reject(404,"Check-in unavailable.")
    return {"ok":True}

@app.post("/api/checkins/{id}/agenda")
def agenda(id: str,body: Consent,user=Depends(actor)):
    if not body.consent:
        reject(400,"Model processing requires consent.")
    throttle(("agenda",user["email"]),5)
    with database().connect() as query:
        row=visible_checkin(query,id,user)
        current=dict(id=id,created=row["created"],**database().decrypt(row["payload"]))
        data=evidence(current,database().timeline(query,row["patient"],50))
    try:
        result=invoke_model("agenda",data)
        items=verify_agenda(data,result)
        with database().connect() as query:
            visible_checkin(query,id,user)
        return dict(model="google/medgemma-2-E4B-it",items=items)
    except HTTPException:
        raise
    except Exception:
        reject(502,"MedGemma did not return a verified agenda. The saved brief is ready to use.")

def model_enabled():
    return (os.getenv("MED_LOCAL")=="1" or bool(os.getenv("MED_LLAMA_URL")) or
            bool(os.getenv("MED_SPACE") and os.getenv("MED_KEY")))

def invoke_model(mode, data):
    if not model_enabled():
        reject(503,"MedGemma is unavailable. The saved brief is ready to use.")
    if not MODEL_LOCK.acquire(False):
        reject(429,"Model busy. Try again shortly.")
    try:
        if os.getenv("MED_LOCAL")=="1" or os.getenv("MED_LLAMA_URL"):
            from med import agenda as generate_agenda, chat_plan
            return generate_agenda(data) if mode=="agenda" else chat_plan(data)
        from inference_client import space_predict
        payload = data if mode=="agenda" else {"mode":"chat_plan","data":data}
        return space_predict(payload,timeout=90)
    finally:
        MODEL_LOCK.release()

Topic = Literal["heart","stroke","bp","diabetes"]

class Question(BaseModel):
    question: str = Field(min_length=1,max_length=1200)
    language: Literal["en","hi","mr"]="en"
    topic: Topic | None=None
    previous_topic: Topic | None=None
    use_model: bool=False

@app.get("/api/chat/config")
def chat_config(user=Depends(actor)):
    patient(user)
    return {"medgemma":model_enabled()}

@app.post("/api/chat")
def chat(body: Question,user=Depends(actor)):
    owner=patient(user)
    question=body.question.strip()
    if not question:
        reject(422,"Enter a question.")
    throttle(("chat",owner),60,window=300)
    forced=safety(question)
    if forced:
        return execute(dict(tool=forced,topic=None,card=None),[],body.language) | {"engine":"rules"}
    draft=bp_draft(question,body.topic or body.previous_topic)
    if draft:
        return dict(tool="prepare_bp",topic="bp",draft=draft,sources=[],engine="rules")
    local=choose_local(question,body.topic,body.previous_topic)
    engine="rules"
    plan=local
    model_status=None
    if body.use_model and model_enabled():
        try:
            throttle(("chat-model",owner),6)
            # Personal records and clinician notes are fetched after route selection.
            _,explicit,data=plan_input(question,body.language,body.topic,body.previous_topic)
            answer=valid_plan(question,invoke_model("chat_plan",data),local,explicit)
            if answer is not None:
                plan=answer
                engine="medgemma"
            else:
                model_status="fallback"
        except Exception:
            model_status="fallback"
    elif body.use_model:
        model_status="unavailable"
    history=[]
    if plan["tool"] in ("latest","compare","feedback"):
        with database().connect() as query:
            history=database().timeline(query,owner)
    reply=execute(plan,history,body.language)
    if reply["tool"]=="clarify" and body.language=="en" and plan["topic"] is None:
        suggestion=topic_suggestion(question)
        if suggestion:
            reply["suggested_topic"]=suggestion
    return reply | {"engine":engine,"model_status":model_status}

app.mount("/",StaticFiles(directory=Path(__file__).parent/"web",html=True),name="web")
