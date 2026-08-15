import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Proxy the FastAPI backend through this domain so the browser only ever
  // talks to one origin. That makes the session cookie first-party — no CORS,
  // no SameSite=None, and no third-party cookie blocking in Safari.
  //
  // Safe because nothing proxied here is long-running: POST /reports returns
  // in milliseconds and the 3-6 minute job happens after the response.
  // NOTE: this runs at BUILD time. Changing BACKEND_URL in the Vercel
  // dashboard has no effect until you redeploy.
  async rewrites() {
    const backend = process.env.BACKEND_URL?.replace(/\/+$/, "");

    if (!backend) {
      // Failing the build beats shipping a site where every /api call 404s
      // with no clue why. Locally there is no proxy — we hit :8000 directly.
      if (process.env.VERCEL) {
        throw new Error(
          "BACKEND_URL is not set. Add it in Vercel → Settings → Environment " +
            "Variables, then redeploy (saving the variable alone does nothing)."
        );
      }
      return [];
    }

    return [{ source: "/api/:path*", destination: `${backend}/:path*` }];
  },
};

export default nextConfig;
