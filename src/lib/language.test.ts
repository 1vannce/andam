import { runInNewContext } from "node:vm";
import { expect, test } from "vitest";
import { isLanguage, LANGUAGE_SCRIPT, languageOf, wordingOf } from "./language";

// Runs the <head> script in a made-up browser.
function load(cookie = "") {
  const root = { dataset: {} as Record<string, string>, lang: "" };
  const document = { documentElement: root, cookie };
  const window = {} as {
    setLanguage: (value: string) => void;
    setTouches: (on: boolean) => void;
  };
  const events: string[] = [];
  runInNewContext(LANGUAGE_SCRIPT, {
    document,
    window,
    dispatchEvent: (event: { type: string }) => events.push(event.type),
    Event: class {
      constructor(public type: string) {}
    },
  });
  return { root, document, window, events };
}

test("a device with nothing saved gets English with the Bisaya touches", () => {
  const { root } = load();
  expect(root.dataset).toEqual({ language: "en", touches: "on" });
});

test("reads the saved language and touches before the first paint", () => {
  const { root } = load("andam-language=tl; andam-touches=off");
  expect(root.dataset).toEqual({ language: "tl", touches: "off" });
  expect(root.lang).toBe("tl");
});

test("anything but off keeps the touches on", () => {
  expect(load("andam-touches=no").root.dataset.touches).toBe("on");
});

test("turning the touches off shows it, remembers it, and tells the page", () => {
  const { root, document, window, events } = load();
  window.setTouches(false);
  expect(root.dataset.touches).toBe("off");
  expect(document.cookie).toMatch(/^andam-touches=off;/);
  expect(events).toEqual(["andam-language"]);
  window.setTouches(true);
  expect(root.dataset.touches).toBe("on");
});

test("a wording is a language, plain when the touches are off", () => {
  expect(wordingOf("en", true)).toBe("en");
  expect(wordingOf("tl", false)).toBe("tl-plain");
  expect(languageOf("tl-plain")).toBe("tl");
  expect(languageOf("ceb")).toBe("ceb");
});

test("only the three languages are languages, not names an object has from its prototype", () => {
  expect(["en", "ceb", "tl"].every(isLanguage)).toBe(true);
  for (const value of ["constructor", "toString", "__proto__", "fr", "", null]) {
    expect(isLanguage(value)).toBe(false);
  }
});
