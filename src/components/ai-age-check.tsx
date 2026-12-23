"use client";

import { useId, useLayoutEffect, useState } from "react";
import { Say } from "@/components/say";
import { adultKey, store, useStored } from "@/lib/device-store";

// Whether the user ticked that they are 18 or older, which the built-in AI needs. The tick is
// asked once and kept on this device until sign-out.
export function useAgeCheck(userId: string) {
  const key = adultKey(userId);
  const stored = useStored(key);
  const isAdult = stored === "1";
  // Ticked on this visit. The box stays, so a wrong tick can be taken back.
  const [isTickedNow, setIsTickedNow] = useState(false);
  const id = useId();
  // Next.js keeps this page in memory after leaving it. The box goes once it was answered.
  useLayoutEffect(() => () => setIsTickedNow(false), []);
  const isShown = stored !== undefined && (!isAdult || isTickedNow);
  return {
    isAdult,
    // Turns the AI's buttons off. The server's version of the page cannot know the answer, so
    // it does not say no.
    isMissing: stored !== undefined && !isAdult,
    // What describes a button that waits for the tick.
    describedBy: isShown ? id : undefined,
    isShown,
    onTick: (on: boolean) => {
      store(key, on ? "1" : null);
      setIsTickedNow(on);
    },
  };
}

// The tick box, above the first button that asks the AI. Only that button waits for it.
export function AiAgeCheck({ age }: { age: ReturnType<typeof useAgeCheck> }) {
  if (!age.isShown) return null;
  return (
    <div>
      <label className="flex min-h-12 items-center gap-3 font-semibold">
        <input
          type="checkbox"
          checked={age.isAdult}
          aria-describedby={age.describedBy}
          onChange={(event) => age.onTick(event.target.checked)}
          className="size-5 shrink-0 accent-primary"
        />
        <Say k="age.tick" />
      </label>
      <p id={age.describedBy} className="pl-8 text-sm text-muted-foreground">
        <Say k="age.why" /> <Say k="age.under" />
      </p>
    </div>
  );
}
