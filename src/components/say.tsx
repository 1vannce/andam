import { Fragment } from "react";
import { LANGUAGE_NAMES, type Language } from "@/lib/language";
import { say, translateMessage, type TextArgs, type TextKey } from "@/lib/text";

const LANGUAGES = Object.keys(LANGUAGE_NAMES) as Language[];

// One piece of app text, sent in every language. src/app/globals.css shows the
// one the device uses, as the theme does. So a page never flashes the wrong
// language, and a page shell that loads before the account still has it.
// Languages that say the same thing share one span. For an attribute, such as
// `aria-label`, use `useText` instead.
export function Say<K extends TextKey>({
  k,
  args,
}: { k: K } & (TextArgs<K> extends []
  ? { args?: undefined }
  : { args: TextArgs<K> })) {
  return (
    <InEach
      line={(language) => say(language, k, ...((args ?? []) as TextArgs<K>))}
    />
  );
}

// A message from the server, such as an error, in the device's language.
export function SayMessage({ message }: { message: string }) {
  return <InEach line={(language) => translateMessage(language, message)} />;
}

function InEach({ line }: { line: (language: Language) => string }) {
  const groups = new Map<string, Language[]>();
  for (const language of LANGUAGES) {
    const text = line(language);
    groups.set(text, [...(groups.get(text) ?? []), language]);
  }
  if (groups.size === 1) return <Fragment>{[...groups.keys()][0]}</Fragment>;
  return [...groups].map(([text, languages]) => (
    <span key={languages.join(" ")} data-say={languages.join(" ")}>
      {text}
    </span>
  ));
}
