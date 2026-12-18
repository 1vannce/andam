import { Fragment } from "react";
import {
  LANGUAGE_NAMES,
  wordingOf,
  type Language,
  type Wording,
} from "@/lib/language";
import { say, translateMessage, type TextArgs, type TextKey } from "@/lib/text";

const LANGUAGES = Object.keys(LANGUAGE_NAMES) as Language[];
const BOTH = [true, false];

// One piece of app text, sent in every language. src/app/globals.css shows the
// one the device uses, as the theme does. So a page never flashes the wrong
// language, and a page shell that loads before the account still has it.
// Languages that say the same thing share one span. For an attribute, such as
// `aria-label`, use `useText` instead.
// A language is marked "en" when its line is the same with Bisaya touches on and off,
// or "en-on" and "en-plain" when they differ.
export function Say<K extends TextKey>({
  k,
  args,
}: { k: K } & (TextArgs<K> extends []
  ? { args?: undefined }
  : { args: TextArgs<K> })) {
  return (
    <InEach
      line={(wording) => say(wording, k, ...((args ?? []) as TextArgs<K>))}
    />
  );
}

// A message from the server, such as an error, in the device's language.
export function SayMessage({ message }: { message: string }) {
  return <InEach line={(wording) => translateMessage(wording, message)} />;
}

function InEach({ line }: { line: (wording: Wording) => string }) {
  const groups = new Map<string, string[]>();
  for (const language of LANGUAGES) {
    const [on, plain] = BOTH.map((touches) => line(wordingOf(language, touches)));
    const marks: [string, string][] =
      on === plain
        ? [[on, language]]
        : [
            [on, `${language}-on`],
            [plain, `${language}-plain`],
          ];
    for (const [text, mark] of marks) {
      groups.set(text, [...(groups.get(text) ?? []), mark]);
    }
  }
  if (groups.size === 1) return <Fragment>{[...groups.keys()][0]}</Fragment>;
  return [...groups].map(([text, marks]) => (
    <span key={marks.join(" ")} data-say={marks.join(" ")}>
      {text}
    </span>
  ));
}
