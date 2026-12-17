"use client";

import { ClipboardPasteIcon, CopyIcon, FileTextIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { guideKey, store, useStored, welcomeKey } from "@/lib/device-store";

const STEPS = [
  {
    icon: FileTextIcon,
    title: "Pick a template",
    text: "Each one knows the format of one kind of task. Tap it on Home and type what the task is.",
  },
  {
    icon: CopyIcon,
    title: "Copy the prompt",
    text: "Paste it in your AI chat, and attach your photos or files there.",
  },
  {
    icon: ClipboardPasteIcon,
    title: "Save the answer",
    text: "Paste the answer back here and save it. Then download it as Word or PDF, and fill in the parts marked BLANK yourself.",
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
        Show the guide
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
      className="m-auto w-[min(28rem,calc(100%-2.5rem))] rounded-2xl border border-border bg-card p-6 text-card-foreground backdrop:bg-background/80"
    >
      <div className="space-y-6">
        {/* Read out again when the step changes. */}
        <div aria-live="polite" className="min-h-56 space-y-3">
          <Icon aria-hidden className="size-10 text-primary" />
          <p className="text-muted-foreground">
            Step {step + 1} of {STEPS.length}
          </p>
          <h2 id={id} className="text-2xl font-bold tracking-tight">
            {title}
          </h2>
          <p className="text-lg">{text}</p>
        </div>
        <div className="flex gap-2">
          {!last && (
            <Button variant="ghost" className="-ml-4" onClick={onClose}>
              Skip
            </Button>
          )}
          {step > 0 && (
            <Button variant="outline" className="ml-auto" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          <Button
            className={step > 0 ? undefined : "ml-auto"}
            onClick={() => (last ? onClose() : setStep(step + 1))}
          >
            {last ? "Done" : "Next"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
