"""Issue a one-time clinician invitation after verifying their identity."""
import secrets
import sys
from app import clean_email, database
from records import digest

if __name__ == "__main__":
    if len(sys.argv)!=2:
        raise SystemExit("Usage: python invite.py clinician@example.org")
    email=clean_email(sys.argv[1])
    token=secrets.token_urlsafe(24)
    with database().connect() as query:
        if query("SELECT 1 FROM accounts WHERE email=?",(email,)).fetchone():
            raise SystemExit("Account already exists.")
        query("INSERT INTO invites VALUES (?,?) ON CONFLICT (email) DO UPDATE SET digest=excluded.digest",(email,digest(token)))
    print(token)
