import os
import tempfile

os.environ.setdefault("SQLITE_PATH", os.path.join(tempfile.mkdtemp(), "t.sqlite"))

from fastapi.testclient import TestClient  # noqa: E402

from cliniq.main import app  # noqa: E402

c = TestClient(app)


def test_accounts_and_ownership():
    r = c.post("/api/auth/register", json={"name": "Asha", "email": "a@example.com", "password": "longpassword"})
    assert r.status_code == 201
    token = r.json()["token"]
    h = {"Authorization": f"Bearer {token}"}
    assert c.post("/api/auth/register", json={"name": "x", "email": "a@example.com", "password": "longpassword"}).status_code == 409
    assert c.post("/api/auth/login", json={"email": "a@example.com", "password": "wrong-password"}).status_code == 401
    assert c.post("/api/auth/login", json={"email": "A@example.com", "password": "longpassword"}).status_code == 200
    assert c.get("/api/auth/me", headers=h).json()["name"] == "Asha"
    assert c.get("/api/auth/me").status_code == 401

    sid = c.post("/api/sessions", json={"language": "en"}, headers=h).json()["id"]
    assert c.get(f"/api/sessions/{sid}", headers=h).status_code == 200
    assert c.get(f"/api/sessions/{sid}").status_code == 404          # guest cannot open it
    assert c.get(f"/api/sessions/{sid}", headers={"Authorization": "Bearer forged.token"}).status_code == 404
    assert [s["id"] for s in c.get("/api/me/sessions", headers=h).json()] == [sid]

    guest = c.post("/api/sessions", json={"language": "hi"}).json()["id"]
    assert c.get(f"/api/sessions/{guest}").status_code == 200       # guests still work
    assert c.post(f"/api/sessions/{guest}/claim", headers=h).status_code == 200
    assert c.get(f"/api/sessions/{guest}").status_code == 404
    assert len(c.get("/api/me/sessions", headers=h).json()) == 2


def test_shared_brief_opens_for_owned_session():
    token = c.post("/api/auth/register", json={"name": "B", "email": "b@example.com", "password": "longpassword"}).json()["token"]
    h = {"Authorization": f"Bearer {token}"}
    sid = c.post("/api/sessions", json={}, headers=h).json()["id"]
    share = c.post(f"/api/sessions/{sid}/share", headers=h).json()["token"]
    assert c.get(f"/api/shared/{share}").status_code == 200
    assert c.post(f"/api/shared/{share}/note", json={"author": "Dr", "text": "ok"}).status_code == 200
