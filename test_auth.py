"""Self-check for the password + JWT logic. No database needed.

Run: python test_auth.py
"""

import os
import uuid

os.environ.setdefault("JWT_SECRET", "test-secret-not-used-in-prod")
os.environ.setdefault("DATABASE_URL", "postgresql://unused")

import jwt

from auth import JWT_ALGORITHM, JWT_SECRET, create_token, hash_password, verify_password


def test_passwords():
    h = hash_password("correct horse battery staple")
    assert h.startswith("$2b$"), "not a bcrypt hash"
    assert "correct horse" not in h, "plaintext leaked into the hash"
    assert verify_password("correct horse battery staple", h)
    assert not verify_password("wrong password", h)
    # Same password must not produce the same hash — bcrypt salts each time.
    assert hash_password("same") != hash_password("same")


def test_tokens():
    uid = uuid.uuid4()
    token = create_token(uid)

    payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    assert payload["sub"] == str(uid)
    assert payload["exp"] > payload["iat"]

    # A token signed with a different secret must be rejected.
    try:
        jwt.decode(token, "attacker-secret", algorithms=[JWT_ALGORITHM])
        raise AssertionError("tampered token was accepted")
    except jwt.InvalidSignatureError:
        pass

    # So must an expired one.
    expired = jwt.encode(
        {"sub": str(uid), "exp": 1_000_000_000}, JWT_SECRET, algorithm=JWT_ALGORITHM
    )
    try:
        jwt.decode(expired, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        raise AssertionError("expired token was accepted")
    except jwt.ExpiredSignatureError:
        pass


if __name__ == "__main__":
    test_passwords()
    test_tokens()
    print("auth self-check passed")
