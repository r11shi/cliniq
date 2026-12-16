"""Browser and API regression test. Accounts and records are temporary fixtures."""
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8931"
PW = "local-test-password"

def start(env, requests):
    proc=subprocess.Popen([sys.executable,"server.py"],env=env)
    for _ in range(60):
        try:
            if requests.get(URL+"/api/health",timeout=300).ok:
                return proc
        except Exception:
            pass
        if proc.poll() is not None:
            break
        time.sleep(.1)
    proc.terminate()
    raise RuntimeError("Development server unavailable.")

with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    env = {**os.environ,"PORT":"8931","HOST":"127.0.0.1","CLINIQ_DB":str(Path(temp)/"test.sqlite"),
           "DATABASE_URL":"","RENDER":"","MED_LOCAL":"","MED_SPACE":"","CLINIQ_HTTPS":""}
    code = subprocess.check_output([sys.executable,"invite.py","doctor@example.test"],text=True,env=env).strip()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME") or None,args=["--no-sandbox"])
    page = browser.new_page()
    errors = []
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.on("dialog",lambda dialog:dialog.accept())
    public = pw.request.new_context(base_url=URL)
    proc = start(env,public)
    def signup(email,invite=""):
        client = pw.request.new_context(base_url=URL)
        assert client.post("/api/signup",data=dict(email=email,password=PW,invite=invite)).status==201
        return client
    try:
        assert public.get("/api/timeline").status==401
        doctor = signup("doctor@example.test",code)
        stranger = signup("stranger@example.test")
        assert doctor.get("/api/me").json()["role"]=="clinician"
        assert stranger.get("/api/panel").status==403
        page.goto(URL)
        page.click("#sign-up")
        page.fill('[name="email"]', "patient@example.test")
        page.fill('[name="password"]', PW)
        page.click("#auth-submit")
        page.wait_for_selector("#checkin")
        assert page.locator("#topic option").count() == 4
        page.select_option("#topic","bp")
        page.fill('input[name="date"]',"2026-01-01")
        page.fill('input[name="systolic"]',"130")
        page.fill('input[name="diastolic"]',"80")
        page.fill("textarea[name=note]","First record")
        page.click("#checkin button.primary")
        page.wait_for_selector("text=First record")
        first_id=page.request.get(URL+"/api/timeline").json()[0]["id"]
        assert doctor.get(f"/api/checkins/{first_id}/brief").status==404
        assert stranger.get(f"/api/checkins/{first_id}/brief").status==404
        assert page.request.post(URL+"/api/shares",data={"email":"doctor@example.test"},headers={"Origin":"https://other.test"}).status==403
        page.fill("#sharing-form input","doctor@example.test")
        page.click("#sharing-form button")
        page.wait_for_selector("#grants button")
        assert doctor.get("/api/panel").json()==["patient@example.test"]
        assert doctor.get("/api/patient?email=patient@example.test").status==200
        assert doctor.post(f"/api/checkins/{first_id}/feedback",data={"text":"Bring the home reading log."}).status==201
        assert stranger.post(f"/api/checkins/{first_id}/feedback",data={"text":"unrelated"}).status==403
        page.fill('input[name="date"]',"2026-01-02")
        page.fill('input[name="systolic"]',"135")
        page.fill('input[name="diastolic"]',"81")
        page.fill("textarea[name=note]","<b>Second record</b>")
        page.click("#checkin button.primary")
        page.wait_for_selector("text=Second record")
        assert page.locator("#brief .text-note b").count()==0
        id=page.request.get(URL+"/api/timeline").json()[0]["id"]
        brief=page.request.get(URL+f"/api/checkins/{id}/brief").json()
        assert brief["comparison"]["systolic"]["delta"]==5
        assert "survey" not in brief and "research" not in brief
        assert doctor.get(f"/api/checkins/{id}/brief").json()["survey"]["n"]==53328
        assert page.request.post(URL+f"/api/checkins/{id}/agenda",data={"consent":True}).status==503
        for locale in ["hi","mr","en"]:
            page.select_option("#language",locale)
            page.set_viewport_size({"width":360,"height":820})
            assert page.evaluate("document.body.scrollWidth <= 360")
        page.click(".emergency summary")
        page.check("#urgent")
        assert not page.locator("#routine").is_visible()
        page.uncheck("#urgent")
        proc.terminate()
        proc.wait(timeout=5)
        proc=start(env,public)
        assert page.request.get(URL+"/api/timeline").json()[1]["reviews"][0]["text"]=="Bring the home reading log."
        page.click("#grants button")
        page.locator("#grants button").wait_for(state="detached")
        assert doctor.get(f"/api/checkins/{first_id}/brief").status==404
        assert b"First record" not in (Path(temp)/"test.sqlite").read_bytes()
        from clinical import verify_agenda
        item={"kind":"followup","source":"past","quote":"Bring the home reading log."}
        data={"current":{"id":"current","note":"Today","measures":{}},"history":[
            {"id":"past","note":"Yesterday","measures":{},"feedback":["Bring the home reading log."]}]}
        assert verify_agenda(data,[item])==[item]
        try:
            verify_agenda(data,[{**item,"source":"current"}])
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid evidence accepted.")
        assert not errors, errors
        if screenshot:=os.getenv("CLINIQ_SCREENSHOT"):
            page.set_viewport_size({"width":1440,"height":1000})
            page.screenshot(path=screenshot,full_page=True)
        print("PASS: role isolation, sharing, revocation, visit memory, encryption, ML fallback, localization and citation validation")
    finally:
        proc.terminate()
