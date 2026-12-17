import type { MODES, THEMES } from "@/db/schema";

// A look is a theme plus a mode, such as pink and dark.
export type Theme = (typeof THEMES)[number];
export type Mode = (typeof MODES)[number];
export type Look = { theme: Theme; mode: Mode };

// The colors are in src/app/globals.css.
export const THEME_NAMES: Record<Theme, string> = {
  pink: "Pink",
  "black-and-white": "Black and white",
  lavender: "Lavender",
  green: "Green",
};

export const MODE_NAMES: Record<Mode, string> = {
  light: "Light",
  dark: "Dark",
  system: "Follow the device",
};

// This device's last look. A cookie, so the sign-in callback can set it too.
export const LOOK_COOKIE = "andam-look";
export const LOOK_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const lookValue = ({ theme, mode }: Look) => `${theme}.${mode}`;

// Runs in <head> before the first paint, so the wrong colors never show.
// It is also the only code that changes the look later, through `window.setLook`.
export const LOOK_SCRIPT = `(function () {
  var themes = ${JSON.stringify(Object.keys(THEME_NAMES))};
  var modes = ${JSON.stringify(Object.keys(MODE_NAMES))};
  var root = document.documentElement;
  var deviceIsDark = matchMedia("(prefers-color-scheme: dark)");
  var theme = "black-and-white";
  var mode = "system";

  function show() {
    root.dataset.theme = theme;
    root.classList.toggle("dark", mode === "dark" || (mode === "system" && deviceIsDark.matches));
  }
  function colorStatusBar() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = getComputedStyle(document.body).backgroundColor;
  }
  function read(value) {
    var parts = value.split(".");
    if (themes.indexOf(parts[0]) < 0 || modes.indexOf(parts[1]) < 0) return;
    theme = parts[0];
    mode = parts[1];
  }

  window.setLook = function (value) {
    read(value);
    document.cookie = "${LOOK_COOKIE}=" + theme + "." + mode + "; path=/; max-age=${LOOK_COOKIE_MAX_AGE}; samesite=lax";
    show();
    colorStatusBar();
  };

  var saved = document.cookie.match(/(?:^|; )${LOOK_COOKIE}=([^;]*)/);
  if (saved) read(saved[1]);
  show();
  addEventListener("load", colorStatusBar);
  deviceIsDark.addEventListener("change", function () {
    show();
    colorStatusBar();
  });
})();`;

declare global {
  interface Window {
    setLook(value: string): void;
  }
}

// Shows a look at once and remembers it on this device.
export const showLook = (look: Look) => window.setLook(lookValue(look));
