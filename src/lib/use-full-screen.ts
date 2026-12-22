import { useEffect, useLayoutEffect, useSyncExternalStore, type RefObject } from "react";

// Full screen for one part of a page: the rest of the page is taken away, so only `part`
// is left to see, to tab to and to scroll (see `data-full-screen` in src/app/globals.css).
// The part stays the same element, so nothing typed in it is lost. It has its own step in
// the browser's history, so a phone's Back button leaves full screen and not the page.
// `name` tells such parts apart. The first button in a part is its way out.
export function useFullScreen(name: string, part: RefObject<HTMLElement | null>) {
  const on = useSyncExternalStore(
    subscribe,
    () => open === name,
    () => false,
  );

  useLayoutEffect(() => {
    const shown = part.current;
    if (!on || !shown) return;
    const before = window.scrollY;
    const address = window.location.href;
    const { top } = shown.getBoundingClientRect();
    const marked: Element[] = [];
    const mark = (element: Element, as: "behind" | "around") => {
      element.setAttribute("data-full-screen", as);
      marked.push(element);
    };
    for (let at: Element = shown; at !== document.body && at.parentElement; at = at.parentElement) {
      for (const other of at.parentElement.children) if (other !== at) mark(other, "behind");
      if (at !== shown) mark(at, "around");
    }
    // The same lines stay on the screen.
    window.scrollTo(0, Math.max(0, -top));
    // The field that had the cursor may be out of sight now.
    if (!shown.contains(document.activeElement)) {
      shown.querySelector("button")?.focus({ preventScroll: true });
    }
    return () => {
      // Still open: the part went away by itself, such as a note that changed in another
      // tab, or the page was left. Next.js keeps it, hidden.
      if (open !== null) {
        open = null;
        // Takes its step out too, once a new page would have its own address.
        setTimeout(() => {
          if (open === null && window.location.href === address) history.back();
        });
      }
      for (const element of marked) element.removeAttribute("data-full-screen");
      window.scrollTo(0, before);
    };
  }, [on, part]);

  useEffect(() => {
    if (!on) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing) close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [on]);

  return {
    on,
    toggle() {
      if (on) return close();
      // With Next.js's own state, or it would reload the page on Back.
      history.pushState(history.state, "");
      change(name);
    },
  };
}

// The part that is in full screen now. Not kept in the history's state, which Next.js
// writes over when a save refreshes the page.
let open: string | null = null;
const listeners = new Set<() => void>();

function change(name: string | null) {
  open = name;
  listeners.forEach((listener) => listener());
}

// Takes its step out of the history too. A second tap before the browser is back does
// nothing here, or it would leave the page.
function close() {
  if (open === null) return;
  change(null);
  history.back();
}

const onBack = () => change(null);

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("popstate", onBack);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("popstate", onBack);
  };
}
