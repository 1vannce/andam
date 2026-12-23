"use client";

import { useId, useLayoutEffect, useState } from "react";
import { FilePicker } from "@/components/file-picker";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import type { Found, Kind } from "@/lib/details-reader";
import type { Piece } from "@/lib/page-lines";
import { loaded } from "@/lib/read-file";
import { useFileReader } from "@/lib/use-file-reader";
import { DetailsReview, type DetailsPlace } from "./details-review";

type Step =
  | { at: "pick"; saved?: boolean }
  // It could be a study load or an old work, so the user says which.
  | { at: "ask"; pages: Piece[][]; signal: AbortSignal }
  | { at: "review"; found: Found[]; kind: Kind };

// Fills the saved details from a study load, or an old worksheet or lesson plan, as a PDF
// or photos. It is read on the device, and nothing is saved until the user checks it.
export function FillFromFile({ place }: { place: DetailsPlace }) {
  const [step, setStep] = useState<Step>({ at: "pick" });
  const id = useId();
  const reader = useFileReader();

  // Next.js keeps this page in memory after leaving it. What a file said must not wait
  // in a hidden page.
  useLayoutEffect(() => () => setStep({ at: "pick" }), []);

  async function show(pages: Piece[][], signal: AbortSignal, picked?: Kind) {
    const { findDetails, kindOf } = await loaded(import("@/lib/details-reader"));
    // The page was left while that loaded.
    if (signal.aborted) return;
    const kind = picked ?? kindOf(pages);
    setStep(
      kind
        ? { at: "review", found: findDetails(pages, kind, place.labels), kind }
        : { at: "ask", pages, signal },
    );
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
    const choose = (kind: Kind) => show(step.pages, step.signal, kind);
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
      <label id={`${id}-file-label`} htmlFor={`${id}-file`} className="block font-semibold">
        <Say k="read.file" />
      </label>
      <p id={`${id}-note`} className="text-sm text-muted-foreground">
        <Say k="read.note" />
      </p>
      <FilePicker
        id={`${id}-file`}
        labelId={`${id}-file-label`}
        describedBy={`${id}-note`}
        reader={reader}
        onPick={(files) => {
          setStep({ at: "pick" });
          reader.read(files, (pages, signal) => show(pages, signal));
        }}
      />
      <p role="status" className="text-muted-foreground empty:hidden">
        {step.saved && <Say k="details.saved" />}
      </p>
    </Box>
  );
}

const Box = ({ children }: { children: React.ReactNode }) => (
  <div className="space-y-3 rounded-xl bg-muted p-4">{children}</div>
);
