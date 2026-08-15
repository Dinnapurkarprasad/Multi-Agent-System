"use client";

import { motion } from "motion/react";
import {
  LuSearch,
  LuBookOpen,
  LuPenLine,
  LuCircleCheck,
  LuLoaderCircle,
} from "react-icons/lu";

const STEPS = [
  { icon: LuSearch, label: "Scouting sources" },
  { icon: LuBookOpen, label: "Reading & scraping" },
  { icon: LuPenLine, label: "Writing sections" },
  { icon: LuCircleCheck, label: "Editing & checking" },
];

/** Spinner only — for inline/button use. */
export function Spinner({ className = "" }: { className?: string }) {
  return (
    <motion.span
      animate={{ rotate: 360 }}
      transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
      className={`inline-flex ${className}`}
    >
      <LuLoaderCircle />
    </motion.span>
  );
}

export default function Loader({ status }: { status: string }) {
  const queued = status === "pending";

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex flex-col items-center py-20"
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <motion.span
          className="absolute inset-0 rounded-full border border-dashed"
          style={{ borderColor: "var(--line)" }}
          animate={{ rotate: 360 }}
          transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
        />
        <Spinner className="text-2xl text-accent" />
      </div>

      <p className="font-display mt-6 text-2xl">
        {queued ? "Queued" : "Researching"}
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:gap-6">
        {STEPS.map(({ icon: Icon, label }, i) => (
          <motion.div
            key={label}
            className="flex items-center gap-2 text-xs text-muted"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{
              duration: 2.6,
              repeat: Infinity,
              delay: i * 0.65,
              ease: "easeInOut",
            }}
          >
            <Icon className="text-sm" />
            {label}
          </motion.div>
        ))}
      </div>

      <p className="mt-10 max-w-xs text-center text-xs leading-relaxed text-faint">
        This takes a few minutes. You can close the tab — the report is saved
        when it finishes.
      </p>
    </motion.div>
  );
}
