from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from auth import (
    clear_session_cookie,
    create_token,
    get_current_user,
    hash_password,
    set_session_cookie,
    verify_password,
)
from db import get_db
from models import User
from oauth import FRONTEND_URL, OAUTH_REDIRECT_URI, google_enabled, oauth
from schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse, status_code=201)
def register(req: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    email = req.email.lower().strip()

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        # If they signed up with Google first, they have no password yet — let
        # them set one and keep the single account rather than rejecting them.
        if existing.password_hash is None:
            existing.password_hash = hash_password(req.password)
            db.commit()
            set_session_cookie(response, create_token(existing.id))
            return AuthResponse(message="Password set successfully", user=existing)
        raise HTTPException(status_code=409, detail="An account with that email exists")

    user = User(
        email=email,
        name=req.name,
        password_hash=hash_password(req.password),
    )
    db.add(user)
    db.commit()

    set_session_cookie(response, create_token(user.id))
    return AuthResponse(message="Registered successfully", user=user)


@router.post("/login", response_model=AuthResponse)
def login(req: LoginRequest, response: Response, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email.lower().strip()).first()

    # Same error for "no such user" and "wrong password" — a different message
    # would let anyone enumerate which emails have accounts.
    if not user or not user.password_hash or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")

    set_session_cookie(response, create_token(user.id))
    return AuthResponse(message="Login successful", user=user)


@router.post("/logout", status_code=204)
def logout(response: Response):
    clear_session_cookie(response)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


# --- Google OAuth ----------------------------------------------------------

@router.get("/google")
async def google_login(request: Request):
    """Send the browser to Google's consent screen."""
    if not google_enabled:
        raise HTTPException(
            status_code=503,
            detail="Google sign-in is not configured on this server",
        )

    # Must match an Authorized redirect URI in Google Cloud Console exactly.
    # url_for() is correct in dev; in prod it returns the app's internal host
    # rather than the public one, so OAUTH_REDIRECT_URI overrides it.
    redirect_uri = OAUTH_REDIRECT_URI or str(request.url_for("google_callback"))
    return await oauth.google.authorize_redirect(request, redirect_uri)


@router.get("/google/callback", name="google_callback")
async def google_callback(request: Request, db: Session = Depends(get_db)):
    """Exchange the code, then upsert the user and hand back a session cookie.

    Errors redirect to the frontend login page with a ?error= param rather than
    returning JSON — the browser navigated here, so the user must land on a
    page, not a raw error body.
    """
    def fail(reason: str) -> RedirectResponse:
        return RedirectResponse(f"{FRONTEND_URL}/login?{urlencode({'error': reason})}")

    if not google_enabled:
        return fail("Google sign-in is not configured")

    try:
        token = await oauth.google.authorize_access_token(request)
    except Exception:
        # Covers a denied consent, an expired state, and a mismatched redirect.
        return fail("Google sign-in was cancelled or failed")

    info = token.get("userinfo")
    if not info or not info.get("email"):
        return fail("Google did not return an email address")

    email = info["email"].lower().strip()
    sub = info["sub"]

    user = db.query(User).filter(User.google_sub == sub).first()

    if not user:
        # Link by email so signing in with Google to an existing password
        # account attaches to that row instead of creating a duplicate.
        user = db.query(User).filter(User.email == email).first()
        if user:
            user.google_sub = sub
        else:
            user = User(email=email, google_sub=sub)
            db.add(user)

    # Google is the better source for these, so refresh them on every sign-in.
    user.name = user.name or info.get("name")
    user.avatar_url = info.get("picture") or user.avatar_url
    db.commit()

    response = RedirectResponse(FRONTEND_URL)
    set_session_cookie(response, create_token(user.id))
    return response
