"""Session storage: SQLite by default, Postgres when DATABASE_URL is set.

Session bodies are encrypted with Fernet when RECORD_KEY is set. Guests need no
account: a guest session is reachable only through its random ID. A signed-in
user's sessions are linked to the account and can only be opened with its token.
"""
import base64
import hashlib
import json
import os
import sqlite3
import threading
import time
from pathlib import Path

_lock = threading.Lock()
DB_PATH = Path(os.getenv("SQLITE_PATH", Path(__file__).resolve().parents[1] / "data" / "cliniq.sqlite"))
TTL = int(os.getenv("SESSION_TTL_DAYS", "30")) * 86400


def _cipher():
    key = os.getenv("RECORD_KEY")
    if not key:
        return None
    from cryptography.fernet import Fernet
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(key.encode()).digest()))


class Store:
    def __init__(self):
        self.url = os.getenv("DATABASE_URL")
        self.cipher = _cipher()
        if self.url:
            import psycopg
            self.pg = psycopg
        else:
            DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as c:
            c.execute("CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, body TEXT NOT NULL, updated DOUBLE PRECISION NOT NULL)")
            c.execute("CREATE TABLE IF NOT EXISTS shares (token TEXT PRIMARY KEY, session_id TEXT NOT NULL, created DOUBLE PRECISION NOT NULL)")
            c.execute("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, "
                      "password TEXT NOT NULL, created DOUBLE PRECISION NOT NULL)")
            c.execute("CREATE TABLE IF NOT EXISTS usage (k TEXT PRIMARY KEY, n INTEGER NOT NULL)")
            c.execute("CREATE TABLE IF NOT EXISTS owners (session_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created DOUBLE PRECISION NOT NULL)")

    def connect(self):
        if self.url:
            return self.pg.connect(self.url, autocommit=True)
        conn = sqlite3.connect(DB_PATH, isolation_level=None, check_same_thread=False)
        return conn

    def q(self, sql):
        return sql.replace("?", "%s") if self.url else sql

    def _encode(self, data):
        raw = json.dumps(data, ensure_ascii=False)
        return self.cipher.encrypt(raw.encode()).decode() if self.cipher else raw

    def _decode(self, body):
        return json.loads(self.cipher.decrypt(body.encode()).decode() if self.cipher else body)

    def get(self, sid):
        with _lock, self.connect() as c:
            row = c.execute(self.q("SELECT body, updated FROM sessions WHERE id = ?"), (sid,)).fetchone()
        if not row or row[1] < time.time() - TTL:
            return None
        return self._decode(row[0])

    def put(self, data):
        body = self._encode(data)
        with _lock, self.connect() as c:
            c.execute(self.q("DELETE FROM sessions WHERE id = ?"), (data["id"],))
            c.execute(self.q("INSERT INTO sessions (id, body, updated) VALUES (?, ?, ?)"), (data["id"], body, time.time()))

    def delete(self, sid):
        with _lock, self.connect() as c:
            c.execute(self.q("DELETE FROM shares WHERE session_id = ?"), (sid,))
            c.execute(self.q("DELETE FROM owners WHERE session_id = ?"), (sid,))
            c.execute(self.q("DELETE FROM sessions WHERE id = ?"), (sid,))

    def share(self, token, sid):
        with _lock, self.connect() as c:
            c.execute(self.q("INSERT INTO shares (token, session_id, created) VALUES (?, ?, ?)"), (token, sid, time.time()))

    def shared(self, token):
        with _lock, self.connect() as c:
            row = c.execute(self.q("SELECT session_id FROM shares WHERE token = ?"), (token,)).fetchone()
        return row[0] if row else None

    # Accounts. Passwords are stored as salted PBKDF2 hashes (see auth.py), never in plain text.
    def add_user(self, uid, email, name, password_hash):
        with _lock, self.connect() as c:
            if c.execute(self.q("SELECT 1 FROM users WHERE email = ?"), (email,)).fetchone():
                return False
            c.execute(self.q("INSERT INTO users (id, email, name, password, created) VALUES (?, ?, ?, ?, ?)"),
                      (uid, email, name, password_hash, time.time()))
        return True

    def user_by_email(self, email):
        with _lock, self.connect() as c:
            row = c.execute(self.q("SELECT id, email, name, password FROM users WHERE email = ?"), (email,)).fetchone()
        return dict(zip(["id", "email", "name", "password"], row)) if row else None

    def user(self, uid):
        with _lock, self.connect() as c:
            row = c.execute(self.q("SELECT id, email, name FROM users WHERE id = ?"), (uid,)).fetchone()
        return dict(zip(["id", "email", "name"], row)) if row else None

    def own(self, sid, uid):
        with _lock, self.connect() as c:
            c.execute(self.q("DELETE FROM owners WHERE session_id = ?"), (sid,))
            c.execute(self.q("INSERT INTO owners (session_id, user_id, created) VALUES (?, ?, ?)"), (sid, uid, time.time()))

    def owner(self, sid):
        with _lock, self.connect() as c:
            row = c.execute(self.q("SELECT user_id FROM owners WHERE session_id = ?"), (sid,)).fetchone()
        return row[0] if row else None

    def owned(self, uid):
        with _lock, self.connect() as c:
            rows = c.execute(self.q("SELECT session_id FROM owners WHERE user_id = ? ORDER BY created DESC"), (uid,)).fetchall()
        return [r[0] for r in rows]

    # Daily AI request counters (per model and per person), keyed like "model:2026-12-16:gemini-...".
    def count(self, key):
        with _lock, self.connect() as c:
            row = c.execute(self.q("SELECT n FROM usage WHERE k = ?"), (key,)).fetchone()
        return row[0] if row else 0

    def bump(self, key):
        with _lock, self.connect() as c:
            c.execute(self.q("INSERT INTO usage (k, n) VALUES (?, 1) ON CONFLICT (k) DO UPDATE SET n = usage.n + 1"), (key,))
