import { languageOf, type Language, type Wording } from "@/lib/language";
import { ceb } from "./ceb";
import { en, enPlain, type Strings } from "./en";
import { tl, tlPlain } from "./tl";

// All app text, by language. English is the source: add a line there first, and
// TypeScript asks for it in the others.
export const TEXT: Record<Language, Strings> = { en, ceb, tl };

// Lines that read differently with "Bisaya touches" off. Bisaya reads the same.
export const PLAIN: Record<Language, Partial<Strings>> = {
  en: enPlain,
  ceb: {},
  tl: tlPlain,
};

export type { Strings };
export type TextKey = keyof Strings;
// What a line needs filled in, such as a count. Empty for plain text.
export type TextArgs<K extends TextKey> = Strings[K] extends (
  ...args: infer A
) => string
  ? A
  : [];

export function say<K extends TextKey>(
  wording: Wording,
  key: K,
  ...args: TextArgs<K>
): string {
  const language = languageOf(wording);
  const line = ((wording !== language && PLAIN[language][key]) ||
    TEXT[language][key]) as string | ((...args: unknown[]) => string);
  return typeof line === "function" ? line(...args) : line;
}

// A line with nothing to fill in.
export type PlainKey = {
  [K in TextKey]: Strings[K] extends string ? K : never;
}[TextKey];

// Server messages are written in English (lines that start with "msg." in ./en.ts).
// This finds a message's line and gives it in `wording`. A message can start with
// a file name, as in "notes.pdf: This file is empty." Unknown text stays as it is.
export function translateMessage(wording: Wording, message: string): string {
  if (languageOf(wording) === "en") return message;
  const key = MESSAGE_KEYS.get(message);
  if (key) return say(wording, key);
  for (
    let at = message.indexOf(": ");
    at >= 0;
    at = message.indexOf(": ", at + 1)
  ) {
    const rest = MESSAGE_KEYS.get(message.slice(at + 2));
    if (rest) return `${message.slice(0, at)}: ${say(wording, rest)}`;
  }
  return message;
}

const MESSAGE_KEYS = new Map(
  (Object.keys(en) as TextKey[])
    .filter(
      (key): key is PlainKey =>
        key.startsWith("msg.") && typeof en[key] === "string",
    )
    .map((key) => [en[key] as string, key]),
);
