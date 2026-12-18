"use client";

import { useSyncExternalStore } from "react";
import { isLanguage, type Language } from "@/lib/language";
import { say, type TextArgs, type TextKey } from "@/lib/text";

const subscribe = (onChange: () => void) => {
  addEventListener("andam-language", onChange);
  return () => removeEventListener("andam-language", onChange);
};
const read = (): Language => {
  const language = document.documentElement.dataset.language;
  return isLanguage(language) ? language : "en";
};

// The device's language, set by LANGUAGE_SCRIPT. English on the server, so a
// page that loads in full shows English in attributes until React starts.
// Visible text uses <Say>, which has no such delay.
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, read, () => "en");
}

// App text as a plain string, for attributes, options and messages.
export function useText() {
  const language = useLanguage();
  return <K extends TextKey>(key: K, ...args: TextArgs<K>) =>
    say(language, key, ...args);
}
