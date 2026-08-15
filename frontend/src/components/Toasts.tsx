"use client";

import { Toaster } from "sonner";

/** Toaster wired to the app's design tokens so toasts follow light/dark. */
export default function Toasts() {
  return (
    <Toaster
      position="bottom-right"
      closeButton
      toastOptions={{
        style: {
          background: "var(--surface)",
          color: "var(--ink)",
          border: "1px solid var(--line)",
          fontFamily: "var(--font-sans), system-ui, sans-serif",
          fontSize: "13px",
          borderRadius: "10px",
        },
      }}
    />
  );
}
