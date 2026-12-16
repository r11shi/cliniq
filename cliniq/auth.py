"""Accounts: email + password, salted PBKDF2-SHA256 hashes, HMAC-signed bearer tokens.

Signing in is optional. A guest can do a full check-up; signing in links check-ups to the
account so they can be reopened from any device and nobody else can open them by ID.
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time

ITERATIONS = 240_000
TOKEN_DAYS = 30
# Set AUTH_SECRET (or RECORD_KEY) in production so tokens survive a restart.
SECRET = (os.getenv("AUTH_SECRET") or os.getenv("RECORD_KEY") or secrets.token_hex(32)).encode()


def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${digest.hex()}"


def check_password(password, stored):
    try:
        _, iterations, salt, digest = stored.split("$")
        test = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), int(iterations))
        return hmac.compare_digest(test.hex(), digest)
    except ValueError:
        return False


def _b64(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def make_token(uid):
    payload = _b64(json.dumps({"u": uid, "e": int(time.time()) + TOKEN_DAYS * 86400}).encode())
    sig = _b64(hmac.new(SECRET, payload.encode(), hashlib.sha256).digest())
    return f"{payload}.{sig}"


def read_token(token):
    """Return the user ID for a valid, unexpired token, else None."""
    try:
        payload, sig = token.split(".")
        good = _b64(hmac.new(SECRET, payload.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, good):
            return None
        data = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
        return data["u"] if data["e"] > time.time() else None
    except (ValueError, KeyError, json.JSONDecodeError):
        return None
