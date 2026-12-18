"use client";

import { useId, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import {
  MODE_NAMES,
  THEME_NAMES,
  showLook,
  type Look,
  type Mode,
  type Theme,
} from "@/lib/look";
import { useSave } from "@/lib/use-save";
import { saveLook } from "./actions";

export function LookPicker({ saved }: { saved: Look }) {
  const [look, setLook] = useState(saved);
  const { error, save } = useSave();
  const lastSaved = useRef(saved);
  const lastPick = useRef(saved);
  const id = useId();

  function pick(next: Look) {
    lastPick.current = next;
    setLook(next);
    showLook(next);
    save(() => saveLook(next), {
      onSaved: () => {
        lastSaved.current = next;
      },
      // Go back to what the account has, unless a newer pick is on its way.
      // Closing the page also ends the request, though the server may have saved it.
      // A closing page never runs the timer, so it keeps the new look.
      onFailed: () => {
        setTimeout(() => {
          if (lastPick.current !== next) return;
          setLook(lastSaved.current);
          showLook(lastSaved.current);
        });
      },
    });
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 font-semibold">
          <Say k="look.color" />
        </legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(Object.keys(THEME_NAMES) as Theme[]).map((theme) => (
            // `data-theme` draws each choice in its own colors.
            <label
              key={theme}
              data-theme={theme}
              className="flex cursor-pointer flex-col gap-3 rounded-xl border border-border bg-background p-3 text-foreground outline-offset-2 outline-ring has-checked:border-foreground has-checked:ring-2 has-checked:ring-foreground has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name={`${id}-theme`}
                className="sr-only"
                checked={look.theme === theme}
                onChange={() => pick({ ...look, theme })}
              />
              <span aria-hidden className="flex h-12 gap-2">
                <span className="flex-1 rounded-sm bg-primary" />
                <span className="w-1/4 rounded-sm bg-accent" />
              </span>
              <span className="text-sm leading-tight font-semibold">
                <Say k={`theme.${theme}`} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-semibold">
          <Say k="look.mode" />
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(MODE_NAMES) as Mode[]).map((mode) => (
            <label
              key={mode}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 outline-offset-2 outline-ring has-checked:border-input has-checked:bg-accent has-checked:text-accent-foreground has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name={`${id}-mode`}
                className="size-4 accent-accent-foreground outline-none"
                checked={look.mode === mode}
                onChange={() => pick({ ...look, mode })}
              />
              <Say k={`mode.${mode}`} />
            </label>
          ))}
        </div>
      </fieldset>

      <ErrorText>{error}</ErrorText>
    </div>
  );
}
