import type { LANGUAGES } from "@/db/schema";

// App text shows in one language. The AI can also mix in a second one, such as
// Tagalog with English (Taglish). Fixed app text cannot mix, so it uses the first.
export type Language = (typeof LANGUAGES)[number];
export type LanguageChoice = { language: Language; languageMix: Language | null };

// Each name in its own language, so a user can find theirs.
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  ceb: "Bisaya",
  tl: "Tagalog",
};

// This device's last language. A cookie, so the sign-in callback can set it too.
export const LANGUAGE_COOKIE = "andam-language";
export const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const isLanguage = (value: unknown): value is Language =>
  typeof value === "string" && Object.hasOwn(LANGUAGE_NAMES, value);

// With "Bisaya touches" off, a few friendly Bisaya lines, such as "Andam na!", are
// written plainly in the app's language. A wording is a language, plus "-plain" when off.
export type Wording = Language | `${Language}-plain`;
export const wordingOf = (language: Language, bisayaTouches: boolean): Wording =>
  bisayaTouches ? language : `${language}-plain`;
export const languageOf = (wording: Wording): Language =>
  wording.replace("-plain", "") as Language;

// This device's last choice, "on" or "off". Its own cookie, so a language cookie from
// before the switch still reads.
export const TOUCHES_COOKIE = "andam-touches";

// Runs in <head> before the first paint. Every piece of text is sent in all
// three languages, and src/app/globals.css shows the one in `data-language`, plain
// when `data-touches` is "off". It is also the only code that changes them later,
// through `window.setLanguage` and `window.setTouches`.
export const LANGUAGE_SCRIPT = `(function () {
  var languages = ${JSON.stringify(Object.keys(LANGUAGE_NAMES))};
  var root = document.documentElement;

  function show(value) {
    if (languages.indexOf(value) < 0) return false;
    root.dataset.language = value;
    root.lang = value;
    return true;
  }

  window.setLanguage = function (value) {
    if (!show(value)) return;
    document.cookie = "${LANGUAGE_COOKIE}=" + value + "; path=/; max-age=${LANGUAGE_COOKIE_MAX_AGE}; samesite=lax";
    dispatchEvent(new Event("andam-language"));
  };

  window.setTouches = function (on) {
    root.dataset.touches = on ? "on" : "off";
    document.cookie = "${TOUCHES_COOKIE}=" + root.dataset.touches + "; path=/; max-age=${LANGUAGE_COOKIE_MAX_AGE}; samesite=lax";
    dispatchEvent(new Event("andam-language"));
  };

  var saved = document.cookie.match(/(?:^|; )${LANGUAGE_COOKIE}=([^;]*)/);
  show(saved ? saved[1] : "en");
  var touches = document.cookie.match(/(?:^|; )${TOUCHES_COOKIE}=([^;]*)/);
  root.dataset.touches = touches && touches[1] === "off" ? "off" : "on";
})();`;

declare global {
  interface Window {
    setLanguage(value: string): void;
    setTouches(on: boolean): void;
  }
}

// Shows a language at once and remembers it on this device.
export const showLanguage = (language: Language) => window.setLanguage(language);

// Turns the Bisaya touches on or off at once and remembers it on this device.
export const showTouches = (on: boolean) => window.setTouches(on);
