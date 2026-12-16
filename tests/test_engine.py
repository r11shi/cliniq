"""Engine tests: no network, no language model."""
from fastapi.testclient import TestClient

from cliniq import guidelines, redflags, reports, risk
from cliniq.main import app
from cliniq.verifier import verify


def test_red_flags_multilingual():
    assert redflags.evaluate(set(), {}, ["my left arm feels numb and speech is slurred"])["level"] == "emergency"
    assert redflags.evaluate(set(), {}, ["सीने में दर्द है और पसीना आ रहा है"])["level"] == "emergency"
    assert redflags.evaluate(set(), {}, ["मला छातीत दुखत आहे"])["level"] == "urgent"
    assert redflags.evaluate(set(), {}, ["I have a mild cough"])["level"] == "none"


def test_red_flags_from_values():
    assert redflags.evaluate(set(), {"sbp": 186, "dbp": 100}, [])["level"] == "urgent"
    assert redflags.evaluate({"confusion"}, {"glucose": 45}, [])["level"] == "emergency"


def test_guidelines():
    levels = {f["feature"]: f["level"] for f in guidelines.interpret({"hba1c": 6.0, "sbp": 132, "dbp": 70})}
    assert levels == {"hba1c": "borderline", "sbp": "high"}


def test_report_units_and_exclusions():
    text = "HbA1c : 7.4 %\nTotal Cholesterol 6.2 mmol/L\nNon-HDL Cholesterol 160 mg/dl\nHDL Cholesterol 0.9 mmol/L\nSerum Creatinine 97 umol/L\nPlatelet count 2.5 lakhs/cumm\nBP: 150/95"
    v = {k: x["value"] for k, x in reports.parse_text(text).items()}
    assert v == {"hba1c": 7.4, "total_chol": 240, "hdl": 35, "creatinine": 1.1, "platelets": 250.0, "sbp": 150.0, "dbp": 95.0}


def test_verifier():
    facts = [{"id": "F1", "text": "HbA1c: 7.4 %"}, {"id": "F2", "text": "HDL cholesterol: 38 mg/dL"}]
    out = verify([
        {"text": "HDL is 38 mg/dL. [F2]", "cites": []},
        {"text": "HbA1c is 9.1%", "cites": ["F1"]},
        {"text": "Take metformin 500 mg", "cites": ["F1"]},
        {"text": "You have diabetes", "cites": ["F1"]},
        {"text": "Unsupported claim", "cites": []},
    ], facts)
    assert [s["text"] for s in out["sentences"]] == ["HDL is 38 mg/dL."]
    assert sorted(d["reason"] for d in out["dropped"]) == sorted(
        ["unsupported number 9.1", "medication dose", "definitive diagnosis wording", "no citation"])


def test_risk_and_questions():
    values = {"age": 58, "male": 1, "hba1c": 7.4, "sbp": 150, "dbp": 95}
    a = risk.assess(values)
    diabetes = next(c for c in a["conditions"] if c["condition"] == "diabetes")
    assert diabetes["probability"] > 0.5 and diabetes["status"] == "flagged"
    qs = risk.next_questions(values)
    assert qs and qs[0]["information_gain"] >= qs[-1]["information_gain"]
    assert not risk.assess({"male": 1})["ready"]


def test_api_flow_without_llm(monkeypatch):
    for key in ("GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY", "MEDGEMMA_URL"):
        monkeypatch.delenv(key, raising=False)
    c = TestClient(app)
    sid = c.post("/api/sessions", json={"language": "mr"}).json()["id"]
    v = c.post(f"/api/sessions/{sid}/profile", json={"age": 61, "male": True}).json()
    assert v["questions"] and v["questions"][0]["text"] != v["questions"][0]["question"]  # Marathi wording
    v = c.post(f"/api/sessions/{sid}/message", json={"text": "तोंड वाकडे झाले आहे"}).json()
    assert v["safety"]["level"] == "emergency" and v["understood"] is not None
    assert c.post(f"/api/sessions/{sid}/summary").json()["summary"]["model"]["provider"] == "rules"
    token = c.post(f"/api/sessions/{sid}/share").json()["token"]
    shared = c.get(f"/api/shared/{token}").json()
    assert shared["id"] is None and shared["safety"]["level"] == "emergency"


def test_care_recommendation():
    from cliniq import care
    none = {"level": "none", "flags": []}
    assert care.recommend({"level": "emergency", "flags": []}, [], {})["level"] == "emergency"
    r = care.recommend(none, [{"feature": "hba1c", "level": "high"}], {"ready": True, "conditions": [{"condition": "heart_disease", "status": "flagged"}]})
    assert r["level"] == "soon" and r["specialists"] == ["diabetologist", "cardiologist"]
    assert care.recommend(none, [{"feature": "total_chol", "level": "borderline"}], {})["level"] == "recheck"
    assert care.recommend(none, [], {"ready": True, "conditions": []}) == {"level": "routine", "specialists": ["physician"], "reasons": []}


def test_no_ai_still_answers(monkeypatch):
    """With every language model down, message/summary/ask/brief still reply (parser and fact fallbacks)."""
    import os, tempfile
    os.environ.setdefault("SQLITE_PATH", os.path.join(tempfile.mkdtemp(), "f.sqlite"))
    from fastapi.testclient import TestClient
    from cliniq import main
    from cliniq.llm import router

    def down(*a, **k):
        raise router.NoModel("down")
    monkeypatch.setattr(router, "chat", down)
    c = TestClient(main.app)
    sid = c.post("/api/sessions", json={}).json()["id"]
    r = c.post(f"/api/sessions/{sid}/message", json={"text": "HbA1c 7.4 %"}).json()
    assert r["understood"]["values"].get("hba1c") == 7.4 and r["note"] is None
    c.post(f"/api/sessions/{sid}/profile", json={"age": 50, "male": True})
    s = c.post(f"/api/sessions/{sid}/summary").json()["summary"]
    assert s["sentences"] and s["model"]["provider"] == "rules"
    assert c.post(f"/api/sessions/{sid}/ask", json={"text": "why?"}).status_code == 200
    assert c.post(f"/api/sessions/{sid}/brief").status_code == 200


def test_daily_allowance_and_caps(monkeypatch):
    import os, tempfile
    os.environ.setdefault("SQLITE_PATH", os.path.join(tempfile.mkdtemp(), "u.sqlite"))
    from fastapi.testclient import TestClient
    from cliniq import main
    from cliniq.llm import router
    monkeypatch.setattr(main, "AI_PER_DAY", 2)
    calls = []
    monkeypatch.setattr(router, "chat", lambda *a, **k: calls.append(1) or (_ for _ in ()).throw(router.NoModel("x")))
    c = TestClient(main.app, headers={"x-forwarded-for": "9.9.9.9"})
    sid = c.post("/api/sessions", json={}).json()["id"]
    before = c.get("/api/usage").json()
    for _ in range(4):
        assert c.post(f"/api/sessions/{sid}/ask", json={"text": "hi"}).status_code == 200  # always answers
    after = c.get("/api/usage").json()
    assert after["limit"] == 2 and after["used"] == 2 and len(calls) == 2 - before["used"]
    # model caps: a model at its cap is skipped
    monkeypatch.setenv("GEMINI_DAILY_LIMIT", "1")
    key = f"model:{router.quota_day()}:m"
    router.usage_add(key)
    assert router.usage_get(key) >= router.cap("gemini")
