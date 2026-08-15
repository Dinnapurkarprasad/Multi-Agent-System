import os

from authlib.integrations.starlette_client import OAuth
from dotenv import load_dotenv

load_dotenv()

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

# Deriving the callback from request.url_for() is right in dev, but wrong
# behind a proxy or load balancer — the app sees its internal http:// host,
# while Google was registered with the public https:// one. Set this in prod.
OAUTH_REDIRECT_URI = os.getenv("OAUTH_REDIRECT_URI")

google_enabled = bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)

oauth = OAuth()

if google_enabled:
    # The discovery document tells Authlib every endpoint and the signing keys,
    # so nothing about Google's URLs is hardcoded here.
    oauth.register(
        name="google",
        client_id=GOOGLE_CLIENT_ID,
        client_secret=GOOGLE_CLIENT_SECRET,
        server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
        client_kwargs={"scope": "openid email profile"},
    )
