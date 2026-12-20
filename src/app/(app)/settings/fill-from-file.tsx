"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Found, Kind } from "@/lib/details-reader";
import type { Piece } from "@/lib/page-lines";
import { readFile, type FileProblem } from "@/lib/read-file";
import { useReady } from "@/lib/use-ready";
import { DetailsReview, type DetailsPlace } from "./details-review";

type Step =
  | { at: "pick"; problem?: FileProblem; saved?: boolean }
  | { at: "reading" }
  // It could be a study load or an old work, so the user says which.
  | { at: "ask"; pages: Piece[][] }
  | { at: "review"; found: Found[]; kind: Kind };

// Fills the saved details from a study load, or an old worksheet or lesson plan. The
// file is read on the device, and nothing is saved until the user checks it.
export function FillFromFile({ place }: { place: DetailsPlace }) {
  const [step, setStep] = useState<Step>({ at: "pick" });
  const id = useId();
  const ready = useReady();
  // Counts the files picked, so one still being read when the page is left is dropped.
  const turn = useRef(0);

  // Next.js keeps this page in memory after leaving it. What a file said must not wait
  // in a hidden page.
  useLayoutEffect(
    () => () => {
      turn.current += 1;
      setStep({ at: "pick" });
    },
    [],
  );

  async function show(pages: Piece[][], picked?: Kind) {
    const { findDetails, kindOf } = await import("@/lib/details-reader");
    const kind = picked ?? kindOf(pages);
    return kind
      ? ({ at: "review", found: findDetails(pages, kind, place.labels), kind } as const)
      : ({ at: "ask", pages } as const);
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    const mine = ++turn.current;
    setStep({ at: "reading" });
    let next: Step;
    try {
      const { pages, problem } = await readFile(file);
      next = pages ? await show(pages) : { at: "pick", problem };
    } catch {
      next = { at: "pick", problem: "unreadable" };
    }
    if (turn.current === mine) setStep(next);
  }

  if (step.at === "review") {
    return (
      <Box>
        <DetailsReview
          found={step.found}
          kind={step.kind}
          place={place}
          onSaved={() => setStep({ at: "pick", saved: true })}
          onCancel={() => setStep({ at: "pick" })}
        />
      </Box>
    );
  }

  if (step.at === "ask") {
    const choose = async (kind: Kind) => setStep(await show(step.pages, kind));
    return (
      <Box>
        <p role="status" className="font-semibold">
          <Say k="read.ask" />
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => choose("load")}>
            <Say k="read.askLoad" />
          </Button>
          <Button variant="outline" onClick={() => choose("work")}>
            <Say k="read.askWork" />
          </Button>
          <Button variant="ghost" onClick={() => setStep({ at: "pick" })}>
            <Say k="common.cancel" />
          </Button>
        </div>
      </Box>
    );
  }

  return (
    <Box>
      <label htmlFor={`${id}-file`} className="block font-semibold">
        <Say k="read.file" />
      </label>
      <p id={`${id}-note`} className="text-muted-foreground">
        <Say k="read.note" />
      </p>
      <Input
        id={`${id}-file`}
        type="file"
        accept="application/pdf,.pdf"
        aria-describedby={`${id}-note`}
        disabled={!ready || step.at === "reading"}
        onChange={(event) => pick(event.target.files?.[0])}
        className="h-auto bg-card py-3"
      />
      <p role="status" className="text-muted-foreground empty:hidden">
        {step.at === "reading" && <Say k="load.reading" />}
        {step.at === "pick" && step.saved && <Say k="details.saved" />}
      </p>
      <p role="alert" className="text-destructive empty:hidden">
        {step.at === "pick" && step.problem && <Say k={`read.${step.problem}`} />}
      </p>
    </Box>
  );
}

const Box = ({ children }: { children: React.ReactNode }) => (
  <div className="space-y-3 rounded-xl bg-muted p-4">{children}</div>
);
