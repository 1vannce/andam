"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const noChange = () => () => {};

// The address now, for a part that draws it and is in the server's HTML. React starts a page
// in pieces, so a tap on one that is ready can change the address before another has started.
// That one must first match its HTML, so it starts from the address the page loaded with.
export function usePath() {
  const pathname = usePathname();
  return useSyncExternalStore(
    noChange,
    () => pathname,
    () => (typeof window === "undefined" ? pathname : window.loadedPath),
  );
}
