"use client";

import { SealCheckIcon } from "@phosphor-icons/react/ssr";
import { useEffect, type ReactNode } from "react";

// The "Andam na!" moment, only on a real finish: a download, or Send to AI with every
// file sent. Never on a save or a task tick. The sheet lifts, the stamp drops onto it,
// the phone buzzes once and the line says what is ready, all in under 0.7 s
// (`.finish-sheet` and `.finish-stamp` in src/app/globals.css). With reduced motion
// the stamp and the line just show, with no buzz. It sits in the page and never
// blocks a tap.
// `run` counts the finishes, so each one plays again. The status region stays on the
// page, so screen readers read each new line.
export function FinishStamp({ run, children }: { run: number; children?: ReactNode }) {
  useEffect(() => {
    if (run === 0) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Android only. iPhones have no vibrate.
    if (!still && typeof navigator.vibrate === "function") navigator.vibrate(20);
  }, [run]);

  return (
    <div role="status" className="empty:hidden">
      {children && (
        <div key={run} className="finish flex items-center gap-3">
          <div
            aria-hidden
            className="finish-sheet dog-ear flex h-16 w-12 shrink-0 items-center justify-center rounded-md border border-border bg-card shadow-sm"
          >
            <SealCheckIcon weight="duotone" className="finish-stamp size-10 text-primary" />
          </div>
          <p className="text-base font-semibold">{children}</p>
        </div>
      )}
    </div>
  );
}
