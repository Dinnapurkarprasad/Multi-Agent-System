"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { LuArrowRight, LuCheck } from "react-icons/lu";
import { FcGoogle } from "react-icons/fc";
import { toast } from "sonner";

import { api, API_BASE } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { Spinner } from "@/components/Loader";
import Wordmark from "@/components/Wordmark";

const field =
  "w-full rounded-lg border hairline bg-surface px-3.5 py-2.5 text-sm outline-none transition placeholder:text-faint focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:opacity-50";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const router = useRouter();
  const params = useSearchParams();
  const shown = useRef(false);

  // The Google callback redirects here with ?error=... when the flow fails —
  // the browser navigated, so there is no fetch response to catch.
  useEffect(() => {
    const oauthError = params.get("error");
    if (oauthError && !shown.current) {
      shown.current = true;
      toast.error("Google sign-in failed", { description: oauthError });
      router.replace(isRegister ? "/register" : "/login");
    }
  }, [params, router, isRegister]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    setError("");

    if (isRegister && password.length < 8) {
      const msg = "Password must be at least 8 characters.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    try {
      const res = isRegister
        ? await api.register(email, password, name)
        : await api.login(email, password);

      // The API returns its own message ("Login successful", "Registered
      // successfully") — show that rather than inventing a second wording.
      toast.success(res.message, {
        description: res.user.name
          ? `Signed in as ${res.user.name}`
          : res.user.email,
      });

      router.push("/");
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Something went wrong. Try again.";
      setError(msg);
      toast.error(isRegister ? "Could not create account" : "Sign in failed", {
        description: msg,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grain flex min-h-screen">
      {/* ---------------------------------------------- pitch (desktop only) */}
      <aside className="relative hidden w-[46%] flex-col justify-between overflow-hidden border-r hairline bg-raised p-12 lg:flex">
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: "var(--accent)" }}
        />

        <Wordmark size="md" />

        <div className="relative max-w-md">
          <motion.h2
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="font-display text-[2.6rem] leading-[1.15]"
          >
            {BRAND.pitch}
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12 }}
            className="mt-6 text-sm leading-relaxed text-muted"
          >
            {BRAND.pitchSub}
          </motion.p>

          <ul className="mt-10 space-y-3">
            {BRAND.proofPoints.map((point, i) => (
              <motion.li
                key={point}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.25 + i * 0.09 }}
                className="flex items-center gap-3 text-sm text-muted"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[10px] text-accent-text">
                  <LuCheck />
                </span>
                {point}
              </motion.li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-faint">{BRAND.tagline}</p>
      </aside>

      {/* ------------------------------------------------------------- form */}
      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-[22rem]"
        >
          <div className="mb-9 lg:hidden">
            <Wordmark size="md" />
          </div>

          <h1 className="font-display text-4xl leading-tight">
            {isRegister ? BRAND.registerHeadline : BRAND.loginHeadline}
          </h1>
          <p className="mt-2.5 text-sm text-muted">
            {isRegister ? BRAND.registerSub : BRAND.loginSub}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-3.5">
            {isRegister && (
              <div>
                <label
                  htmlFor="name"
                  className="mb-1.5 block text-xs font-medium text-muted"
                >
                  Name <span className="text-faint">(optional)</span>
                </label>
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  disabled={loading}
                  className={field}
                />
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                disabled={loading}
                className={field}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                Password{" "}
                {isRegister && (
                  <span className="text-faint">(min 8 characters)</span>
                )}
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isRegister ? "new-password" : "current-password"}
                disabled={loading}
                className={field}
              />
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                className="rounded-lg border border-red-500/25 bg-red-500/5 px-3 py-2 text-xs text-red-600 dark:text-red-400"
              >
                {error}
              </motion.p>
            )}

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: loading ? 1 : 1.015 }}
              whileTap={{ scale: loading ? 1 : 0.985 }}
              className="group flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-paper transition hover:opacity-90 disabled:opacity-50"
            >
              {loading ? (
                <Spinner />
              ) : (
                <>
                  {isRegister ? "Create account" : "Sign in"}
                  <LuArrowRight className="transition group-hover:translate-x-0.5" />
                </>
              )}
            </motion.button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            <span className="text-[10px] uppercase tracking-[0.16em] text-faint">
              or
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>

          {/* A plain link, not fetch(): OAuth needs a real browser navigation
              so Google can redirect back. fetch() fails on that redirect. */}
          <a
            href={`${API_BASE}/auth/google`}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border hairline bg-surface px-4 py-2.5 text-sm transition hover:bg-raised"
          >
            <FcGoogle className="text-base" />
            Continue with Google
          </a>

          <p className="mt-8 text-center text-xs text-muted">
            {isRegister ? "Already have an account? " : "No account yet? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-medium text-accent-text hover:underline"
            >
              {isRegister ? "Sign in" : "Create one"}
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
}
