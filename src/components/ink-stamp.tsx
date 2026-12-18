"use client";

import { useEffect } from "react";

// Starts the ink on every ink stamp button (`.ink-stamp` in src/app/globals.css): it
// spreads from where the finger landed, or from the middle for a key press. One
// listener for the whole page, so links styled as buttons get it too.
export function InkStamp() {
  useEffect(() => {
    function stamp(target: EventTarget | null, at?: { x: number; y: number }) {
      const button = target instanceof Element ? target.closest<HTMLElement>(".ink-stamp") : null;
      if (!button || button.matches(":disabled, [aria-disabled='true']")) return;
      const box = button.getBoundingClientRect();
      const x = at ? at.x - box.left : box.width / 2;
      const y = at ? at.y - box.top : box.height / 2;
      // Wide enough to reach the farthest corner.
      const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
      button.style.setProperty("--ink-x", `${x}px`);
      button.style.setProperty("--ink-y", `${y}px`);
      button.style.setProperty("--ink-size", `${Math.ceil(reach * 2)}px`);
      // Start again when tapped before the last ink has dried.
      button.removeAttribute("data-inked");
      void button.offsetWidth;
      button.setAttribute("data-inked", "");
    }
    const press = (event: PointerEvent) => {
      if (event.isPrimary && event.button === 0) {
        stamp(event.target, { x: event.clientX, y: event.clientY });
      }
    };
    // A click with no pointer behind it came from Enter or Space.
    const key = (event: MouseEvent) => {
      if (event.detail === 0) stamp(event.target);
    };
    const dry = (event: AnimationEvent) => {
      if (event.animationName === "ink-spread" && event.target instanceof Element) {
        event.target.removeAttribute("data-inked");
      }
    };
    document.addEventListener("pointerdown", press);
    document.addEventListener("click", key);
    document.addEventListener("animationend", dry);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("click", key);
      document.removeEventListener("animationend", dry);
    };
  }, []);
  return null;
}
