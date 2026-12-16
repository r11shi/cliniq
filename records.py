"""Database queries and encryption for visit records."""
import base64
import hashlib
import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from cryptography.fernet import Fernet

SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts (
 email TEXT PRIMARY KEY,
 password TEXT NOT NULL,
 role TEXT NOT NULL CHECK (role IN ('patient','clinician'))
);
CREATE TABLE IF NOT EXISTS invites (
 email TEXT PRIMARY KEY,
 digest TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 digest TEXT PRIMARY KEY,
 email TEXT NOT NULL REFERENCES accounts(email) ON DELETE CASCADE,
 expiry BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS grants (
 patient TEXT NOT NULL REFERENCES accounts(email) ON DELETE CASCADE,
 clinician TEXT NOT NULL REFERENCES accounts(email) ON DELETE CASCADE,
 PRIMARY KEY (patient, clinician)
);
CREATE TABLE IF NOT EXISTS checkins (
 id TEXT PRIMARY KEY,
 patient TEXT NOT NULL REFERENCES accounts(email) ON DELETE CASCADE,
 created TEXT NOT NULL,
 payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS checkins_patient ON checkins(patient, created);
CREATE TABLE IF NOT EXISTS reviews (
 id TEXT PRIMARY KEY,
 checkin TEXT NOT NULL REFERENCES checkins(id) ON DELETE CASCADE,
 clinician TEXT NOT NULL,
 created TEXT NOT NULL,
 body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reviews_checkin ON reviews(checkin, created);
"""

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


class Database:
    def __init__(self):
        self.url = os.environ.get("DATABASE_URL")
        self.path = Path(os.environ.get("CLINIQ_DB", "private/records.sqlite"))
        secret = os.environ.get("RECORD_KEY")
        if os.getenv("RENDER") and (not self.url or not secret):
            raise RuntimeError("Render requires DATABASE_URL and RECORD_KEY.")
        if not secret:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            path = self.path.with_suffix(".key")
            try:
                fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                with os.fdopen(fd, "w") as out:
                    out.write(Fernet.generate_key().decode())
            except FileExistsError:
                pass
            secret = path.read_text().strip()
        if len(secret) < 32:
            raise RuntimeError("RECORD_KEY requires at least 32 characters.")
        self.cipher = Fernet(base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest()))
        with self.connect() as query:
            for statement in SCHEMA.split(";"):
                if statement.strip():
                    query(statement)

    @contextmanager
    def connect(self):
        if self.url:
            import psycopg
            from psycopg.rows import dict_row
            options = {"sslmode": "require"} if os.getenv("RENDER") else {}
            with psycopg.connect(self.url, row_factory=dict_row, connect_timeout=8, **options) as db:
                yield lambda sql, args=(): db.execute(sql.replace("?", "%s"), args)
        else:
            db = sqlite3.connect(self.path, timeout=10)
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys=ON")
            try:
                with db:
                    yield db.execute
            finally:
                db.close()

    def encrypt(self, value):
        return self.cipher.encrypt(json.dumps(value, ensure_ascii=False).encode()).decode()

    def decrypt(self, value):
        return json.loads(self.cipher.decrypt(value.encode()))

    def timeline(self, query, patient, limit=50):
        rows = query("SELECT * FROM checkins WHERE patient=? ORDER BY created DESC,id DESC LIMIT ?", (patient, limit))
        return [dict(id=row["id"], created=row["created"], **self.decrypt(row["payload"]),
                     reviews=self.comments(query, row["id"])) for row in rows]

    def comments(self, query, checkin):
        rows = query("SELECT clinician,created,body FROM reviews WHERE checkin=? ORDER BY created DESC,id DESC LIMIT 10", (checkin,))
        return [dict(author=row["clinician"], created=row["created"], text=self.decrypt(row["body"])) for row in rows]
