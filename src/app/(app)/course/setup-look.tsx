"use client";

import { useLayoutEffect } from "react";

// Takes the menu away while someone new picks a program: there is nowhere else to go yet.
// ../layout.tsx hides it while <html> has `data-setup`. Runs its cleanup when the page is
// left, also when Next.js keeps it, hidden.
export function SetupLook() {
  useLayoutEffect(() => {
    const page = document.documentElement;
    page.setAttribute("data-setup", "");
    return () => page.removeAttribute("data-setup");
  }, []);
  return null;
}
