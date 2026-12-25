"use client";

import { XIcon } from "@phosphor-icons/react/ssr";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { stepsKey, store, useStored } from "@/lib/device-store";
import { useText } from "@/lib/use-text";

const STEPS = ["steps.type", "steps.send", "steps.paste"] as const;

// How Andam works, in three steps, on Home and on a format's page. It is part of the page,
// so it covers nothing. Hidden on one, it is hidden on both, on this device, until the tours
// are shown again in Settings.
export function ThreeSteps({ userId }: { userId: string }) {
  const hidden = useStored(stepsKey(userId));
  const t = useText();
  // `undefined` means not known yet. Nothing until then, so it never shows and goes.
  if (hidden !== null) return null;
  return (
    <section
      aria-label={t("steps.label")}
      className="flex items-start gap-2 rounded-xl border border-border bg-card py-2 pr-1 pl-4 text-card-foreground"
    >
      <ol className="flex min-w-0 flex-1 flex-col self-center gap-2 py-2 md:flex-row md:flex-wrap md:gap-x-6">
        {STEPS.map((step, i) => (
          <li key={step} className="flex gap-2 text-sm font-semibold">
            <span aria-hidden className="text-muted-foreground">
              {i + 1}
            </span>
            <Say k={step} />
          </li>
        ))}
      </ol>
      <Button
        variant="ghost"
        aria-label={t("steps.hide")}
        className="size-12 shrink-0 p-0 text-muted-foreground"
        onClick={() => store(stepsKey(userId), "hidden")}
      >
        <XIcon aria-hidden className="size-5" />
      </Button>
    </section>
  );
}
