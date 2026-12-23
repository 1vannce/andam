"use client";

import Link from "next/link";
import { Activity, useEffect, useRef, useState, type ReactNode } from "react";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Button, buttonVariants } from "@/components/ui/button";
import { draftKey, store, useStored } from "@/lib/device-store";

type Step = { id: string; title: string; kind: ReactNode; view: ReactNode };

// One thing of the set at a time. Where the user stopped stays on this device, by the thing
// and not its number, since things can be added or taken out in between.
export function Steps({ userId, setId, steps }: { userId: string; setId: string; steps: Step[] }) {
  const key = draftKey(userId, setId, "step");
  const stored = useStored(key);
  const at = Math.max(steps.findIndex(({ id }) => id === stored), 0);
  const step = steps[at];
  // Opened once, they stay in the page, so answers typed in a quiz are not lost on Back.
  const [opened, setOpened] = useState<string[]>([]);
  if (step && !opened.includes(step.id)) setOpened([...opened, step.id]);

  const title = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [at]);
  function go(to: number) {
    moved.current = true;
    store(key, steps[to].id);
  }

  if (!step) {
    return (
      <p className="text-muted-foreground">
        <Say k="sets.empty" />
      </p>
    );
  }
  return (
    <div className="space-y-6">
      <div ref={title} tabIndex={-1} className="space-y-1 wrap-anywhere outline-none">
        <p className="text-sm font-semibold text-muted-foreground">
          <Say k="sets.step" args={[at + 1, steps.length]} /> · {step.kind}
        </p>
        <PageTitle>{step.title}</PageTitle>
      </div>
      {steps
        .filter(({ id }) => id === step.id || opened.includes(id))
        .map(({ id, view }) => (
          <Activity key={id} mode={id === step.id ? "visible" : "hidden"}>
            <div>{view}</div>
          </Activity>
        ))}
      <div className="flex flex-wrap gap-3">
        <Button variant="gray" disabled={at === 0} onClick={() => go(at - 1)}>
          <Say k="sets.back" />
        </Button>
        {at < steps.length - 1 ? (
          <Button variant="outline" onClick={() => go(at + 1)}>
            <Say k="sets.next" />
          </Button>
        ) : (
          <Link
            href={`/study/sets/${setId}`}
            // Next time starts from the top.
            onClick={() => store(key, null)}
            className={buttonVariants({ variant: "outline" })}
          >
            <Say k="sets.done" />
          </Link>
        )}
      </div>
    </div>
  );
}
