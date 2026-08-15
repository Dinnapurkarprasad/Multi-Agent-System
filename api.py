import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware

from auth import JWT_SECRET
from routes_auth import router as auth_router
from routes_reports import router as reports_router

app = FastAPI(title="Multi-Agent Research System")

# Authlib parks the OAuth CSRF `state` here between the redirect to Google and
# the callback. Without this the callback fails with a mismatching_state error.
#
# session_cookie MUST NOT be "session" (the Starlette default) — that is the
# name auth.py uses for the JWT, and this middleware rewrites its own cookie on
# every response, silently clobbering the login.
app.add_middleware(
    SessionMiddleware,
    secret_key=JWT_SECRET,
    session_cookie="oauth_state",
    max_age=600,  # only needs to outlive one round trip to Google
    same_site="lax",  # must survive Google's cross-site redirect back
    https_only=False,  # ponytail: dev only — set True once served over HTTPS
)

# Next.js dev server is a different origin, so the browser blocks calls without
# this. allow_credentials is what lets the session cookie through, and it is
# incompatible with allow_origins=["*"] — the explicit origin is required.
# Comma-separated in prod, e.g. "https://verity.vercel.app". Wildcards are not
# an option: allow_credentials=True is incompatible with allow_origins=["*"].
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(reports_router)


@app.get("/health")
def health():
    return {"status": "ok"}
