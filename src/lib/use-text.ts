"use client";

import { useSyncExternalStore } from "react";
import { isLanguage, wordingOf, type Wording } from "@/lib/language";
import { say, type TextArgs, type TextKey } from "@/lib/text";

const subscribe = (onChange: () => void) => {
  addEventListener("andam-language", onChange);
  return () => removeEventListener("andam-language", onChange);
};
const read = (): Wording => {
  const { language, touches } = document.documentElement.dataset;
  return wordingOf(isLanguage(language) ? language : "en", touches !== "off");
};

// The device's language and Bisaya touches, set by LANGUAGE_SCRIPT. English with
// touches on the server, so a page that loads in full shows that in attributes until
// React starts. Visible text uses <Say>, which has no such delay.
export function useWording(): Wording {
  return useSyncExternalStore(subscribe, read, () => "en");
}

// App text as a plain string, for attributes, options and messages.
export function useText() {
  const wording = useWording();
  return <K extends TextKey>(key: K, ...args: TextArgs<K>) =>
    say(wording, key, ...args);
}
