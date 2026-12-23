"use client";

import { useId, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { SaveStatus } from "@/components/save-status";
import { Say } from "@/components/say";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { LANGUAGES } from "@/lib/choices";
import {
  LANGUAGE_NAMES,
  showLanguage,
  showTouches,
  type LanguageChoice,
} from "@/lib/language";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { saveLanguage, saveTouches } from "./actions";

export function LanguagePicker({
  saved,
  savedTouches,
}: {
  saved: LanguageChoice;
  savedTouches: boolean;
}) {
  const [choice, setChoice] = useState(saved);
  // Which control was used last, so a failed save is reported beside it.
  const [fromMix, setFromMix] = useState(false);
  const { pending, saved: isSaved, error, save } = useSave({ background: true });
  const lastSaved = useRef(saved);
  const lastPick = useRef(saved);
  const id = useId();
  const t = useText();

  function pick(next: LanguageChoice) {
    lastPick.current = next;
    setFromMix(next.language === choice.language);
    setChoice(next);
    showLanguage(next.language);
    save(() => saveLanguage(next), {
      onSaved: () => {
        lastSaved.current = next;
      },
      // Go back to what the account has, unless a newer pick is on its way.
      onFailed: () => {
        setTimeout(() => {
          if (lastPick.current !== next) return;
          setChoice(lastSaved.current);
          showLanguage(lastSaved.current.language);
        });
      },
    });
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3">
          <h2 className="text-2xl font-semibold">
            <Say k="language.main" />
          </h2>
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {LANGUAGES.map((language) => (
            <label
              key={language}
              lang={language}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 outline-offset-2 outline-ring has-checked:border-input has-checked:bg-accent has-checked:text-accent-foreground has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name={`${id}-language`}
                className="size-4 accent-accent-foreground outline-none"
                checked={choice.language === language}
                onChange={() =>
                  pick({
                    language,
                    // The mix cannot be the same language.
                    languageMix:
                      choice.languageMix === language
                        ? null
                        : choice.languageMix,
                  })
                }
              />
              {LANGUAGE_NAMES[language]}
            </label>
          ))}
        </div>
      </fieldset>

      <SaveStatus pending={!fromMix && pending} saved={!fromMix && isSaved} />
      <ErrorText>{fromMix ? null : error}</ErrorText>

      <BisayaTouches saved={savedTouches} />

      {/* The mix only changes the copied prompt, so it has its own heading. */}
      <div className="space-y-4 pt-6">
        <h2 className="text-2xl font-semibold">
          <Say k="language.answers" />
        </h2>
        <SaveStatus pending={fromMix && pending} saved={fromMix && isSaved} />
        <div className="space-y-2">
          <label htmlFor={`${id}-mix`} className="block font-semibold">
            <Say k="language.mix" />
          </label>
          <NativeSelect
            id={`${id}-mix`}
            className="w-full bg-card sm:w-72"
            value={choice.languageMix ?? ""}
            aria-describedby={`${id}-mix-note`}
            onChange={(event) =>
              pick({
                ...choice,
                languageMix:
                  LANGUAGES.find((language) => language === event.target.value) ??
                  null,
              })
            }
          >
            <NativeSelectOption value="">
              {t("language.noMix")}
            </NativeSelectOption>
            {LANGUAGES.filter((language) => language !== choice.language).map(
              (language) => (
                <NativeSelectOption key={language} value={language}>
                  {t(
                    "language.mixWith",
                    LANGUAGE_NAMES[choice.language],
                    LANGUAGE_NAMES[language],
                  )}
                </NativeSelectOption>
              ),
            )}
          </NativeSelect>
          <p id={`${id}-mix-note`} className="text-sm text-muted-foreground">
            <Say k="language.mixNote" />
          </p>
        </div>
      </div>

      <ErrorText>{fromMix ? error : null}</ErrorText>
    </div>
  );
}

// Its own save, so a failed one is reported beside it and undoes only it.
function BisayaTouches({ saved }: { saved: boolean }) {
  const [on, setOn] = useState(saved);
  const { pending, saved: isSaved, error, save } = useSave({ background: true });
  const lastSaved = useRef(saved);
  const lastPick = useRef(saved);
  const id = useId();

  function pick(next: boolean) {
    lastPick.current = next;
    setOn(next);
    showTouches(next);
    save(() => saveTouches({ bisayaTouches: next }), {
      onSaved: () => {
        lastSaved.current = next;
      },
      // Go back to what the account has, unless a newer pick is on its way.
      onFailed: () => {
        setTimeout(() => {
          if (lastPick.current !== next) return;
          setOn(lastSaved.current);
          showTouches(lastSaved.current);
        });
      },
    });
  }

  return (
    <div className="space-y-1">
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input
          type="checkbox"
          checked={on}
          aria-describedby={`${id}-note`}
          onChange={(event) => pick(event.target.checked)}
          className="size-5 shrink-0 accent-primary"
        />
        <Say k="language.touches" />
      </label>
      <p id={`${id}-note`} className="pl-8 text-sm text-muted-foreground">
        <Say k="language.touchesNote" />
      </p>
      <SaveStatus below pending={pending} saved={isSaved} />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
