"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { LuMenu, LuArrowUp, LuDownload, LuTriangleAlert } from "react-icons/lu";
import { toast } from "sonner";

import { ApiError, api } from "@/lib/api";
import type { ReportDetail, ReportSummary, User } from "@/lib/api";
import { useResizable } from "@/lib/useResizable";
import { BRAND } from "@/lib/brand";
import Avatar from "@/components/Avatar";
import Sidebar from "@/components/Sidebar";
import Report from "@/components/Report";
import Loader, { Spinner } from "@/components/Loader";

const POLL_MS = 3000;

const EXAMPLES = [
  "What is computer vision",
  "Groq LPU vs Nvidia GPU for inference",
  "Retrieval augmented generation in 2026",
];

export default function Home() {
  const router = useRouter();
  const { width, dragging, start } = useResizable();

  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [active, setActive] = useState<ReportDetail | null>(null);
  const [topic, setTopic] = useState("");
  const [drawer, setDrawer] = useState(false);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const refreshList = useCallback(async () => {
    try {
      setReports(await api.listReports());
    } catch {
      /* the sidebar failing to refresh is not worth interrupting anyone over */
    }
  }, []);

  const handleAuthError = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) {
        toast.error("Session expired", { description: "Please sign in again." });
        router.replace("/login");
        return true;
      }
      return false;
    },
    [router]
  );

  // Auth gate, then the initial list. One effect, sequential — the list is
  // pointless until we know who the user is.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const me = await api.me();
        if (cancelled) return;
        setUser(me);

        const list = await api.listReports();
        if (!cancelled) setReports(list);
      } catch {
        if (!cancelled) router.replace("/login");
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => stopPolling, [stopPolling]);

  const poll = useCallback(
    (id: string) => {
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const report = await api.getReport(id);
          setActive(report);

          if (report.status === "done") {
            stopPolling();
            refreshList();
            // The whole point of background jobs: this can land minutes later,
            // on a different report than the one being viewed.
            toast.success("Report ready", { description: report.topic });
          } else if (report.status === "failed") {
            stopPolling();
            refreshList();
            toast.error("Research failed", {
              description: report.error?.slice(0, 140) ?? report.topic,
            });
          }
        } catch (e) {
          stopPolling();
          if (!handleAuthError(e)) {
            toast.error("Lost track of that report", {
              description: "Open it from the sidebar to check its status.",
            });
          }
        }
      }, POLL_MS);
    },
    [handleAuthError, refreshList, stopPolling]
  );

  async function startResearch(q: string) {
    const trimmed = q.trim();
    if (trimmed.length < 3) {
      toast.error("Topic is too short", {
        description: "Give the agents at least a few words to work with.",
      });
      return;
    }

    try {
      const created = await api.createReport(trimmed);
      setTopic("");
      setDrawer(false);
      setActive({ ...created, content_md: null, error: null });
      await refreshList();
      poll(created.id);

      toast.success("Research started", {
        description: "This takes a few minutes — you can close the tab.",
      });
    } catch (e) {
      if (handleAuthError(e)) return;
      toast.error("Could not start research", {
        description: e instanceof Error ? e.message : "Try again in a moment.",
      });
    }
  }

  async function openReport(id: string) {
    setDrawer(false);
    try {
      const report = await api.getReport(id);
      setActive(report);
      if (report.status === "pending" || report.status === "running") poll(id);
      else stopPolling();
    } catch (e) {
      if (handleAuthError(e)) return;
      toast.error("Could not open that report");
    }
  }

  async function removeReport(id: string) {
    const target = reports.find((r) => r.id === id);
    try {
      await api.deleteReport(id);
      if (active?.id === id) {
        stopPolling();
        setActive(null);
      }
      await refreshList();
      toast.success("Report deleted", { description: target?.topic });
    } catch (e) {
      if (handleAuthError(e)) return;
      toast.error("Could not delete that report");
    }
  }

  async function logout() {
    try {
      await api.logout();
      toast.success("Signed out");
    } catch {
      // The cookie may already be gone; sending them to /login is still right.
      toast.error("Sign out may not have completed");
    }
    router.replace("/login");
  }

  function download() {
    if (!active?.content_md) return;
    const url = URL.createObjectURL(
      new Blob([active.content_md], { type: "text/markdown" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${active.topic.slice(0, 60).replace(/\s+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded", { description: `${a.download}` });
  }

  if (checking || !user) {
    return (
      <div className="grain flex min-h-screen items-center justify-center">
        <Spinner className="text-xl text-accent" />
      </div>
    );
  }

  const busy = active?.status === "pending" || active?.status === "running";

  return (
    <div className="grain flex h-screen overflow-hidden">
      {/* ------------------------------------------------ sidebar + resizer */}
      <div
        style={{ width }}
        className={`fixed inset-y-0 left-0 z-40 shrink-0 transition-transform md:static md:translate-x-0 ${
          drawer ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Sidebar
          reports={reports}
          activeId={active?.id ?? null}
          onSelect={openReport}
          onDelete={removeReport}
          onNew={() => {
            stopPolling();
            setActive(null);
            setDrawer(false);
          }}
        />
      </div>

      <div
        onMouseDown={start}
        data-dragging={dragging}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        className="resizer hidden md:block"
      />

      {drawer && (
        <div
          onClick={() => setDrawer(false)}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      )}

      {/* ------------------------------------------------------------- main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b hairline px-4">
          <button
            onClick={() => setDrawer((o) => !o)}
            aria-label="Toggle sidebar"
            className="rounded-lg p-1.5 text-muted transition hover:text-ink md:hidden"
          >
            <LuMenu />
          </button>

          <p className="truncate text-[13px] text-muted">
            {active?.topic ?? BRAND.tagline}
          </p>

          <Avatar user={user} onLogout={logout} />
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[46rem] px-6 py-10">
            <AnimatePresence mode="wait">
              {!active && (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="pt-16 text-center"
                >
                  <h1 className="font-display text-[2.9rem] leading-[1.1] sm:text-6xl">
                    Ask anything.
                    <br />
                    <span className="italic text-accent-text">
                      Get a real report.
                    </span>
                  </h1>
                  <p className="mx-auto mt-5 max-w-sm text-sm leading-relaxed text-muted">
                    {BRAND.pitchSub}
                  </p>

                  <div className="mt-10 flex flex-wrap justify-center gap-2">
                    {EXAMPLES.map((ex) => (
                      <motion.button
                        key={ex}
                        whileHover={{ y: -2 }}
                        onClick={() => startResearch(ex)}
                        className="rounded-full border hairline bg-surface px-3.5 py-1.5 text-xs text-muted transition hover:border-accent hover:text-accent-text"
                      >
                        {ex}
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}

              {active && busy && <Loader key="loading" status={active.status} />}

              {active?.status === "failed" && (
                <motion.div
                  key="failed"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 rounded-xl border border-red-500/25 bg-red-500/5 p-4"
                >
                  <p className="flex items-center gap-2 text-sm font-medium text-red-600 dark:text-red-400">
                    <LuTriangleAlert /> Research failed
                  </p>
                  <p className="mt-1.5 break-words text-xs leading-relaxed text-muted">
                    {active.error}
                  </p>
                </motion.div>
              )}

              {active?.status === "done" && active.content_md && (
                <motion.article
                  key={active.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  <div className="mb-8 flex items-center justify-between border-b hairline pb-3">
                    <span className="text-[10px] uppercase tracking-[0.16em] text-faint">
                      Report
                    </span>
                    <button
                      onClick={download}
                      className="flex items-center gap-1.5 rounded-lg border hairline bg-surface px-2.5 py-1.5 text-xs text-muted transition hover:border-accent hover:text-accent-text"
                    >
                      <LuDownload /> Markdown
                    </button>
                  </div>
                  <Report markdown={active.content_md} />
                </motion.article>
              )}
            </AnimatePresence>
          </div>
        </main>

        {/* ------------------------------------------------------ composer */}
        <div className="shrink-0 border-t hairline px-4 py-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startResearch(topic);
            }}
            className="mx-auto flex max-w-[46rem] items-center gap-2 rounded-xl border hairline bg-surface px-2 py-1.5 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/12"
          >
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="What should we research?"
              className="flex-1 bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-faint"
            />
            <motion.button
              type="submit"
              disabled={topic.trim().length < 3}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              aria-label="Start research"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink text-paper transition disabled:opacity-25"
            >
              <LuArrowUp />
            </motion.button>
          </form>
          <p className="mt-2 text-center text-[11px] text-faint">
            Reports take a few minutes · you can close the tab
          </p>
        </div>
      </div>
    </div>
  );
}
