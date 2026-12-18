import type { Language } from "@/lib/language";
import { ceb } from "./ceb";
import { en, type Strings } from "./en";
import { tl } from "./tl";

// All app text, by language. English is the source: add a line there first, and
// TypeScript asks for it in the others.
export const TEXT: Record<Language, Strings> = { en, ceb, tl };

export type { Strings };
export type TextKey = keyof Strings;
// What a line needs filled in, such as a count. Empty for plain text.
export type TextArgs<K extends TextKey> = Strings[K] extends (
  ...args: infer A
) => string
  ? A
  : [];

export function say<K extends TextKey>(
  language: Language,
  key: K,
  ...args: TextArgs<K>
): string {
  const line = TEXT[language][key] as string | ((...args: unknown[]) => string);
  return typeof line === "function" ? line(...args) : line;
}

// A line with nothing to fill in.
export type PlainKey = {
  [K in TextKey]: Strings[K] extends string ? K : never;
}[TextKey];

// Server messages are written in English (lines that start with "msg." in ./en.ts).
// This finds a message's line and gives it in `language`. A message can start with
// a file name, as in "notes.pdf: This file is empty." Unknown text stays as it is.
export function translateMessage(language: Language, message: string): string {
  if (language === "en") return message;
  const key = MESSAGE_KEYS.get(message);
  if (key) return say(language, key);
  for (
    let at = message.indexOf(": ");
    at >= 0;
    at = message.indexOf(": ", at + 1)
  ) {
    const rest = MESSAGE_KEYS.get(message.slice(at + 2));
    if (rest) return `${message.slice(0, at)}: ${say(language, rest)}`;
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
