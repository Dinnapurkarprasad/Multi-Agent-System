# Deployment

## The one constraint that decides everything

**The backend cannot go on Vercel.** `POST /reports` returns in milliseconds and hands the
work to `BackgroundTasks`, which runs *in the same process* for 3–6 minutes afterwards.
Serverless functions are killed the moment they return a response — the job would die every
time, leaving rows stuck at `running`.

So: **frontend on Vercel, backend on a container host that stays running.**

---

## Backend host — pick one

| Host | Free tier | Notes |
|---|---|---|
| **Render** | Yes, but **spins down after 15 min idle** | Easiest setup. A spun-down instance kills in-flight background jobs. Paid tier ($7/mo) removes this. |
| **Railway** | Trial credit, then paid | No idle spin-down. Cleanest experience. |
| **Fly.io** | Small free allowance | Most control, steepest learning curve. |

**Recommendation: Railway** if you can spend a little, **Render** to try it free — but know that
a report started right before an idle spin-down is lost. Neon is already serverless Postgres,
so the database is fine either way.

---

## The cookie problem — and three ways around it

Your auth is an httpOnly cookie. Once frontend and backend are on **different domains**
(`verity.vercel.app` vs `verity-api.onrender.com`), that cookie is third-party. Browsers
treat this harshly, and Safari blocks it outright.

### Option A — Vercel rewrites (recommended, no custom domain needed)

Proxy the backend through your Next.js domain. The browser only ever talks to
`verity.vercel.app`, so the cookie is **first-party** and everything just works — no CORS,
no `SameSite=None`, no third-party cookie blocking.

`frontend/next.config.ts`:
```ts
const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.BACKEND_URL}/:path*`,
      },
    ];
  },
};
```

Then set `NEXT_PUBLIC_API_URL=/api` — the API client already reads that variable, and a
relative base makes every call same-origin.

Safe here because **no request through the proxy is long-running**: `POST /reports` returns
immediately and polling is fast. Vercel's function timeout is never approached.

*Cost:* proxied requests count toward Vercel usage. Fine at this scale.

### Option B — Subdomains of one domain

If you own `verity.app`: frontend at `verity.app`, backend at `api.verity.app`. Same site, so
`SameSite=Lax` keeps working and no proxy is needed. Cleanest architecture; needs a domain.

### Option C — Cross-site cookies

Keep the two default domains and set `COOKIE_SAMESITE=none` + `COOKIE_SECURE=true`. Works in
Chrome today, **blocked in Safari**, and increasingly restricted elsewhere. Use only as a
stopgap.

---

## Environment variables

### Backend (Render/Railway dashboard)

```
GROQ_API_KEY=...
TAVILY_API_KEY=...
DATABASE_URL=postgresql://...@ep-xxx.REGION.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=<a NEW one — do not reuse the dev secret>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

Then, **depending on which option above**:

| Variable | Option A (proxy) | Option B (subdomains) | Option C (cross-site) |
|---|---|---|---|
| `FRONTEND_URL` | `https://verity.vercel.app` | `https://verity.app` | `https://verity.vercel.app` |
| `ALLOWED_ORIGINS` | *(unused — same-origin)* | `https://verity.app` | `https://verity.vercel.app` |
| `COOKIE_SAMESITE` | `lax` | `lax` | `none` |
| `COOKIE_SECURE` | `true` | `true` | `true` |
| `OAUTH_REDIRECT_URI` | `https://verity.vercel.app/api/auth/google/callback` | `https://api.verity.app/auth/google/callback` | `https://verity-api.onrender.com/auth/google/callback` |

`OAUTH_REDIRECT_URI` exists because `request.url_for()` returns the app's *internal* host
behind a proxy — `http://0.0.0.0:8000/...` — which Google will reject.

### Frontend (Vercel dashboard → Settings → Environment Variables)

Option A:
```
NEXT_PUBLIC_API_URL=/api
BACKEND_URL=https://verity-api.onrender.com
```
Option B or C:
```
NEXT_PUBLIC_API_URL=https://api.verity.app        # or the onrender URL
```

`BACKEND_URL` has no `NEXT_PUBLIC_` prefix on purpose — it is only read server-side by the
rewrite, so it never ships to the browser.

---

## Google Cloud Console — production

Add these **alongside** the localhost ones (don't replace — you still want local dev to work).

**Authorized redirect URIs**, matching whichever option you chose:

| Option | URI |
|---|---|
| A (proxy) | `https://verity.vercel.app/api/auth/google/callback` |
| B (subdomains) | `https://api.verity.app/auth/google/callback` |
| C (cross-site) | `https://verity-api.onrender.com/auth/google/callback` |

**Authorized JavaScript origins:** leave empty — the redirect flow does not use them.

**Also:** move the OAuth consent screen from *Testing* to *Production* (APIs & Services →
OAuth consent screen → Publish app). While in Testing mode only accounts you explicitly list
as test users can sign in.

---

## Backend deploy config

`.python-version` (already in the repo root) pins the interpreter to 3.11.15. If the host
ignores it, set a `PYTHON_VERSION=3.11.15` environment variable instead.

### Monorepo: one repo, two deploy targets

Both apps live in one repo, so each host needs telling which part is its own.

| | Root Directory | Build | Start |
|---|---|---|---|
| **Render** (backend) | *leave blank* — `requirements.txt` is at the repo root | `pip install -r requirements.txt` | `uvicorn api:app --host 0.0.0.0 --port $PORT` |
| **Vercel** (frontend) | `frontend` | auto-detected | auto-detected |

Render clones the whole repo including `frontend/`, but never builds it — it only runs the
commands above, and `node_modules` is gitignored so the folder is a couple of hundred KB of
source. Harmless.

To stop frontend-only pushes from triggering a pointless backend redeploy:
**Render → Settings → Build Filters → Ignored Paths:** `frontend/**`

Vercel does the equivalent automatically once Root Directory is set to `frontend`.

**Start command:**
```
uvicorn api:app --host 0.0.0.0 --port $PORT
```

`$PORT` is injected by the host — hardcoding 8000 fails on both Render and Railway.

**Do not add `--workers`.** Multiple workers each keep their own in-process background jobs,
and a poll can land on a worker that knows nothing about the job. One worker is correct until
you move to a real queue.

**Build command:** `pip install -r requirements.txt`

**Tables:** run `python init_db.py` once against the production `DATABASE_URL` — from your
laptop with the prod URL temporarily in `.env`, or via the host's shell.

---

## Order of operations

1. Deploy the backend first — you need its URL before anything else can be configured
2. `python init_db.py` against the production database
3. Check `https://your-backend/health` returns `{"status":"ok"}`
4. Deploy the frontend to Vercel with `NEXT_PUBLIC_API_URL` pointing at the backend
5. Add the production redirect URI in Google Cloud Console
6. Set `OAUTH_REDIRECT_URI`, `FRONTEND_URL`, `COOKIE_*` on the backend, redeploy
7. Publish the OAuth consent screen

---

## Verification

- `GET /health` on the backend returns ok
- Register with email/password on the deployed frontend → DevTools → Application → Cookies:
  a `session` cookie exists, `HttpOnly` and `Secure` both ticked
- Reload the page — you stay logged in (proves the cookie survives a round trip)
- Sign in with Google → lands back signed in, avatar shows your Google photo
- Start a research job, **close the tab**, come back a few minutes later — the report is in
  the sidebar, finished. This is the one that proves background jobs survive on your host.
- Log in as a second user and confirm their sidebar is empty

---

## Known ceilings

<!-- ponytail: in-process BackgroundTasks — jobs die on restart/redeploy/idle spin-down and
     cannot scale past one worker. Move to Celery/RQ + Redis when that becomes real. -->

- **A redeploy kills in-flight jobs.** Those rows sit at `running` forever. Cheap mitigation:
  treat `status='running' AND created_at < now() - interval '15 minutes'` as failed on read.
- **One worker only**, for the reason above.
- **Render free tier spins down after 15 minutes idle**, which has the same effect as a
  redeploy for any job in flight.
