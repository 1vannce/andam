import { useSyncExternalStore } from "react";

// How much shorter the page must get to be a keyboard, and not the browser's own bars.
const KEYBOARD = 150;
// How long the keyboard's place must stay the same before something is put on it.
const STILL = 150;
// By then a keyboard has closed, or the next field has the cursor.
const LEFT = 500;

// A phone's keyboard: null while it is closed. "resized" when the page itself got
// shorter, so `bottom: 0` is right on top of the keyboard and the browser keeps it there.
// That needs `interactiveWidget: "resizes-content"` in the page's `viewport`. Other
// pages, and Safari before 27.3, draw the keyboard over the page: then it is the top of
// the keyboard, in px from the top of the window, or "moving" while that changes. Code
// is always a moment late there, so hide what follows it until it is still.
// While it is open, <html> has `data-keyboard`, which takes the bar at the bottom of a
// phone away (src/app/globals.css). On a shorter page the bar would sit on the keyboard.
export type Keyboard = null | "resized" | "moving" | number;

let keyboard: Keyboard = null;
// The size of the page with no keyboard.
let full = { width: 0, height: 0 };
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
let stop: AbortController | undefined;

const typing = () => !!document.activeElement?.closest("input, textarea, [contenteditable='true']");

function find(): Keyboard {
  const seen = window.visualViewport!;
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  if (width !== full.width) {
    // Turned on its side with the keyboard open: how tall it is without is not known yet.
    const open = keyboard === "resized" && typing();
    full = { width, height: open ? height + KEYBOARD + 1 : height };
  } else if (height > full.height) full = { width, height };
  // The page zoomed in with two fingers is shorter too.
  if (seen.scale > 1.05) return null;
  // It opens only for a field, and only on a touch screen can a shorter page mean that.
  if (keyboard === null && !typing()) return null;
  if (full.height - height > KEYBOARD && matchMedia("(pointer: coarse)").matches) return "resized";
  return height - seen.height > KEYBOARD ? Math.round(seen.offsetTop + seen.height) : null;
}

function set(next: Keyboard) {
  if (next === keyboard) return;
  keyboard = next;
  document.documentElement.toggleAttribute("data-keyboard", next !== null);
  listeners.forEach((listener) => listener());
}

function moved() {
  clearTimeout(timer);
  const next = find();
  if (typeof next !== "number" || next === keyboard) return set(next);
  set("moving");
  timer = setTimeout(() => set(find()), STILL);
}

// A window made shorter in another way, such as two apps side by side, is not a keyboard
// for longer than there is a field.
function left() {
  setTimeout(() => {
    if (typing()) return;
    full = { width: 0, height: 0 };
    moved();
  }, LEFT);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!stop && window.visualViewport) {
    stop = new AbortController();
    const { signal } = stop;
    find();
    window.visualViewport.addEventListener("resize", moved, { signal });
    window.visualViewport.addEventListener("scroll", moved, { signal });
    window.addEventListener("resize", moved, { signal });
    document.addEventListener("focusout", left, { signal });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    stop?.abort();
    stop = undefined;
    clearTimeout(timer);
    set(null);
  };
}

export const useKeyboard = (): Keyboard =>
  useSyncExternalStore(
    subscribe,
    () => keyboard,
    () => null,
  );
