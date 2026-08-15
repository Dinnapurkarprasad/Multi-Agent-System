"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Drag-to-resize width, clamped to a sane range. */
export function useResizable(initial = 288, min = 220, max = 480) {
  const [width, setWidth] = useState(initial);
  const [dragging, setDragging] = useState(false);
  const frame = useRef<number | null>(null);

  const start = useCallback(() => setDragging(true), []);

  useEffect(() => {
    if (!dragging) return;

    function onMove(e: MouseEvent) {
      // Coalesce to one update per frame — mousemove fires far faster than
      // React can usefully re-render.
      if (frame.current !== null) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setWidth(Math.min(max, Math.max(min, e.clientX)));
      });
    }

    function onUp() {
      setDragging(false);
    }

    // Kills text selection and cursor flicker while dragging over content.
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [dragging, min, max]);

  return { width, dragging, start };
}
