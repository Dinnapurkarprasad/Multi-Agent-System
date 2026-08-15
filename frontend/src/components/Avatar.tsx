"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { LuLogOut } from "react-icons/lu";
import type { User } from "@/lib/api";

function initials(user: User) {
  const source = user.name?.trim() || user.email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return (
    parts.length > 1
      ? parts[0][0] + parts[1][0]
      : source.slice(0, 2)
  ).toUpperCase();
}

export default function Avatar({
  user,
  onLogout,
}: {
  user: User;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // avatar_url is only ever set from Google's `picture`. Those URLs 403 often
  // enough (rate limits, referrer policy) that falling back to initials
  // matters — otherwise the button renders as an empty circle.
  const showPhoto = Boolean(user.avatar_url) && !imgFailed;

  // Click-away and Escape. Without these the menu is a trap on touch.
  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border hairline bg-surface text-[11px] font-semibold tracking-wide"
      >
        {showPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatar_url ?? ""}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-accent-text">{initials(user)}</span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border hairline bg-surface shadow-lg shadow-black/10"
          >
            <div className="border-b hairline px-4 py-3">
              {user.name && (
                <p className="truncate text-sm font-medium">{user.name}</p>
              )}
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <button
              role="menuitem"
              onClick={onLogout}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-red-600 transition hover:bg-red-500/8 dark:text-red-400"
            >
              <LuLogOut className="text-sm" />
              Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
