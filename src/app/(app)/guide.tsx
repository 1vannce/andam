"use client";

import { ClipboardTextIcon, CopyIcon, FileTextIcon } from "@phosphor-icons/react/ssr";
import { useEffect, useId, useRef, useState } from "react";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import type { PlainKey } from "@/lib/text";
import { guideKey, store, useStored, welcomeKey } from "@/lib/device-store";

const STEPS: { icon: typeof FileTextIcon; title: PlainKey; text: PlainKey }[] = [
  {
    icon: FileTextIcon,
    title: "guide.pickTitle",
    text: "guide.pickText",
  },
  {
    icon: CopyIcon,
    title: "guide.copyTitle",
    text: "guide.copyText",
  },
  {
    icon: ClipboardTextIcon,
    title: "guide.saveTitle",
    text: "guide.saveText",
  },
];

// Shows once on this device, after the welcome message is closed.
export function Guide({ userId, afterWelcome }: { userId: string; afterWelcome: boolean }) {
  const welcomed = useStored(welcomeKey(userId));
  const seen = useStored(guideKey(userId));
  // `undefined` means not known yet, as in ./(home)/welcome.tsx.
  if (seen !== null || (afterWelcome && !welcomed)) return null;
  return <GuideDialog onClose={() => store(guideKey(userId), "1")} />;
}

// For Settings.
export function OpenGuide() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Say k="guide.show" />
      </Button>
      {open && <GuideDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function GuideDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const { icon: Icon, title, text } = STEPS[step];
  const last = step === STEPS.length - 1;
  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      // Escape counts as skipping.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-border bg-card p-6 text-card-foreground backdrop:bg-background/80"
    >
      <div className="space-y-6">
        {/* Read out again when the step changes. */}
        <div aria-live="polite" className="min-h-56 space-y-3">
          <Icon aria-hidden className="size-12 text-foreground" />
          <p className="text-muted-foreground">
            <Say k="guide.step" args={[step + 1, STEPS.length]} />
          </p>
          <h2 id={id} className="text-2xl font-bold tracking-tight">
            <Say k={title} />
          </h2>
          <p className="text-base">
            <Say k={text} />
          </p>
        </div>
        <div className="flex gap-2">
          {!last && (
            <Button variant="ghost" className="-ml-4" onClick={onClose}>
              <Say k="guide.skip" />
            </Button>
          )}
          {step > 0 && (
            <Button variant="outline" className="ml-auto" onClick={() => setStep(step - 1)}>
              <Say k="common.back" />
            </Button>
          )}
          <Button
            className={step > 0 ? undefined : "ml-auto"}
            onClick={() => (last ? onClose() : setStep(step + 1))}
          >
            <Say k={last ? "guide.done" : "guide.next"} />
          </Button>
        </div>
      </div>
    </dialog>
  );
}
