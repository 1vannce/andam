"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

// An opened note and other saved work have the same kind of address, so the page tells
// the menu (./nav.tsx) which list it is in.
type ItemTab = "/notes" | "/items";

let shown: ItemTab | undefined;
const listeners = new Set<() => void>();

function show(tab: ItemTab | undefined) {
  shown = tab;
  listeners.forEach((listener) => listener());
}

// Next.js keeps a page after leaving it, hidden, and runs the cleanup then.
export function ItemTab({ tab }: { tab: ItemTab }) {
  useLayoutEffect(() => {
    show(tab);
    return () => show(undefined);
  }, [tab]);
  return null;
}

// Not known until the item has loaded.
export const useItemTab = () =>
  useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => shown,
    () => undefined,
  );
