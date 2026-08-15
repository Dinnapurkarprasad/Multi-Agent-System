import os
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import Cookie, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from db import get_db
from models import User

load_dotenv()

JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET is not set — generate one with: openssl rand -hex 32")

JWT_ALGORITHM = "HS256"
TOKEN_DAYS = 7
COOKIE_NAME = "session"

# Cookie scope depends on how the app is served:
#   same-site  (localhost, or api.foo.com + app.foo.com) -> lax  + secure off/on
#   cross-site (foo.vercel.app + bar.onrender.com)       -> none + secure ON
# SameSite=None REQUIRES Secure, so browsers reject the pair over plain HTTP.
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "lax").lower()
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"

if COOKIE_SAMESITE == "none" and not COOKIE_SECURE:
    raise RuntimeError("COOKIE_SAMESITE=none requires COOKIE_SECURE=true")


# --- passwords -------------------------------------------------------------

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


# --- tokens ----------------------------------------------------------------

def create_token(user_id: uuid.UUID) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": str(user_id), "iat": now, "exp": now + timedelta(days=TOKEN_DAYS)},
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )


def set_session_cookie(response: Response, token: str) -> None:
    """Store the JWT in an httpOnly cookie.

    httpOnly keeps the token out of reach of JavaScript, so an XSS bug cannot
    steal it. localhost:3000 and localhost:8000 are the same site (same host,
    different port), so the SameSite=Lax default works in dev without Secure.
    """
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
        max_age=TOKEN_DAYS * 24 * 60 * 60,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


# --- dependency ------------------------------------------------------------

def get_current_user(
    # alias, not the parameter name — otherwise the cookie read here silently
    # drifts from COOKIE_NAME if that constant is ever changed.
    session: str | None = Cookie(default=None, alias=COOKIE_NAME),
    db: Session = Depends(get_db),
) -> User:
    """The single choke point where auth is enforced. Raises 401 on any failure."""
    if not session:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        payload = jwt.decode(session, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        # Expired, tampered, or malformed — all the same to the caller.
        raise HTTPException(status_code=401, detail="Invalid or expired session")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User no longer exists")

    return user
