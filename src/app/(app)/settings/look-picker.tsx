"use client";

import { DeviceMobileIcon, MoonIcon, SunIcon } from "@phosphor-icons/react/ssr";
import { useId, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { SaveStatus } from "@/components/save-status";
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

const MODE_ICONS: Record<Mode, typeof SunIcon> = {
  light: SunIcon,
  dark: MoonIcon,
  system: DeviceMobileIcon,
};

export function LookPicker({ saved }: { saved: Look }) {
  const [look, setLook] = useState(saved);
  const { pending, saved: isSaved, error, save } = useSave({ background: true });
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
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-3">
          <h2 className="text-2xl font-semibold">
            <Say k="look.title" />
          </h2>
        </legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(Object.keys(THEME_NAMES) as Theme[]).map((theme) => (
            // `data-theme` draws each choice in its own colors.
            <label
              key={theme}
              data-theme={theme}
              className="flex cursor-pointer flex-col gap-3 rounded-xl border border-border bg-background p-3 text-foreground outline-offset-2 outline-ring has-checked:border-foreground has-checked:ring-2 has-checked:ring-foreground has-focus-visible:outline-3"
            >
              <span aria-hidden className="flex h-12 gap-2">
                <span className="flex-1 rounded-sm bg-primary" />
                <span className="w-1/4 rounded-sm bg-buddy-greeting" />
                <span className="w-1/4 rounded-sm bg-accent" />
              </span>
              <span className="mt-auto flex items-center justify-between gap-2">
                <span className="text-sm leading-tight font-semibold">
                  <Say k={`theme.${theme}`} />
                </span>
                <input
                  type="radio"
                  name={`${id}-theme`}
                  className="size-4 shrink-0 accent-accent-foreground outline-none"
                  checked={look.theme === theme}
                  onChange={() => pick({ ...look, theme })}
                />
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3">
          <h2 className="text-2xl font-semibold">
            <Say k="look.mode" />
          </h2>
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(MODE_NAMES) as Mode[]).map((mode) => {
            const Icon = MODE_ICONS[mode];
            const picked = look.mode === mode;
            return (
              <label
                key={mode}
                className="relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-2 text-center font-semibold outline-offset-2 outline-ring has-checked:border-input has-checked:bg-accent has-checked:text-accent-foreground has-focus-visible:outline-3"
              >
                <input
                  type="radio"
                  name={`${id}-mode`}
                  className="sr-only"
                  checked={picked}
                  onChange={() => pick({ ...look, mode })}
                />
                {/* Filled when picked, so it does not depend on color alone. */}
                <Icon aria-hidden weight={picked ? "fill" : "regular"} className="size-6" />
                <span className="leading-tight">
                  <Say k={`mode.${mode}`} />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <SaveStatus pending={pending} saved={isSaved} />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
