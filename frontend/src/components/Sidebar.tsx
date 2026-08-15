"use client";

import { motion, AnimatePresence } from "motion/react";
import { LuPlus, LuTrash2, LuFileText, LuTriangleAlert } from "react-icons/lu";

import type { ReportStatus, ReportSummary } from "@/lib/api";
import { Spinner } from "@/components/Loader";
import Wordmark from "@/components/Wordmark";

function StatusMark({ status }: { status: ReportStatus }) {
  if (status === "running" || status === "pending")
    return <Spinner className="text-[11px] text-accent" />;
  if (status === "failed")
    return <LuTriangleAlert className="text-[11px] text-red-500" />;
  return <LuFileText className="text-[11px] text-faint" />;
}

function timeAgo(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function Sidebar({
  reports,
  activeId,
  onSelect,
  onDelete,
  onNew,
}: {
  reports: ReportSummary[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <aside className="flex h-full flex-col bg-raised">
      <div className="px-5 pb-4 pt-5">
        <Wordmark size="sm" />
      </div>

      <div className="px-3">
        <motion.button
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.985 }}
          onClick={onNew}
          className="flex w-full items-center justify-center gap-2 rounded-lg border hairline bg-surface px-3 py-2.5 text-sm font-medium transition hover:border-accent hover:text-accent-text"
        >
          <LuPlus className="text-sm" />
          New research
        </motion.button>
      </div>

      <p className="px-5 pb-1.5 pt-6 text-[10px] uppercase tracking-[0.16em] text-faint">
        Library
      </p>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {reports.length === 0 && (
          <p className="px-3 py-8 text-center text-xs leading-relaxed text-faint">
            Nothing here yet.
            <br />
            Your reports will collect below.
          </p>
        )}

        <AnimatePresence initial={false}>
          {reports.map((r) => {
            const active = activeId === r.id;
            return (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.18 }}
                className={`group relative mb-0.5 overflow-hidden rounded-lg transition ${
                  active ? "bg-surface shadow-sm" : "hover:bg-surface/60"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="active-report"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-accent"
                  />
                )}

                <button
                  onClick={() => onSelect(r.id)}
                  className="flex w-full items-start gap-2.5 px-3.5 py-2.5 pr-9 text-left"
                >
                  <span className="mt-[3px] shrink-0">
                    <StatusMark status={r.status} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-[13px] leading-snug ${
                        active ? "font-medium" : ""
                      }`}
                    >
                      {r.topic}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-faint">
                      {r.status === "done"
                        ? timeAgo(r.created_at)
                        : r.status === "failed"
                          ? "failed"
                          : "researching…"}
                    </span>
                  </span>
                </button>

                <button
                  onClick={() => onDelete(r.id)}
                  aria-label={`Delete report: ${r.topic}`}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-xs text-faint opacity-0 transition hover:bg-red-500/10 hover:text-red-500 focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <LuTrash2 />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </aside>
  );
}
