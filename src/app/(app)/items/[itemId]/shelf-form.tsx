"use client";

import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import type { Leaf } from "@/lib/shelf";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { saveShelf } from "../actions";

type Exam = { id: string; exam: string; topics: { id: string; name: string; leaves: Leaf[] }[] };

const SUMMARY =
  "flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden";

// Puts a saved work on the School to work page: as one of the best, and under the exam topics
// it helps with. Closed at first, since most days it is not needed.
export function ShelfForm({
  id,
  exams,
  topics,
  portfolio,
}: {
  id: string;
  exams: Exam[];
  topics: string[];
  portfolio: boolean;
}) {
  const [picked, setPicked] = useState(topics);
  const [best, setBest] = useState(portfolio);
  const [done, setDone] = useState(false);
  const { pending, error, save } = useSave();
  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setDone(false), []);

  const box = (key: string, label: React.ReactNode, on: boolean, change: (on: boolean) => void) => (
    <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-primary"
        checked={on}
        onChange={(event) => {
          setDone(false);
          change(event.target.checked);
        }}
      />
      <span className="min-w-0 break-words">{label}</span>
    </label>
  );

  return (
    <details className="group/shelf rounded-xl border border-border bg-card px-4 py-1">
      <summary className={SUMMARY}>
        <Say k="shelf.title" />
        <CaretDownIcon aria-hidden className="size-5 shrink-0 group-open/shelf:rotate-180" />
      </summary>
      <form
        className="space-y-4 pt-2 pb-3"
        onSubmit={(event) => {
          event.preventDefault();
          save(() => saveShelf({ id, topics: picked, portfolio: best }), {
            onSaved: () => setDone(true),
          });
        }}
      >
        {box("best", <Say k="shelf.best" />, best, setBest)}
        {exams.length > 0 && (
          <p className="text-muted-foreground">
            <Say k="shelf.tagNote" />
          </p>
        )}
        {exams.map((exam) => (
          <details key={exam.id} className="group/exam" open={exams.length === 1 || undefined}>
            <summary className={SUMMARY}>
              {exam.exam}
              <CaretDownIcon aria-hidden className="size-5 shrink-0 group-open/exam:rotate-180" />
            </summary>
            <div className="space-y-4 pt-2">
              {exam.topics.map((topic) => (
                <fieldset key={topic.id} className="min-w-0">
                  <legend className="font-semibold">{topic.name}</legend>
                  {topic.leaves.map((leaf) =>
                    box(leaf.id, leaf.name, picked.includes(leaf.id), (on) =>
                      setPicked(on ? [...picked, leaf.id] : picked.filter((other) => other !== leaf.id)),
                    ),
                  )}
                </fieldset>
              ))}
            </div>
          </details>
        ))}
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="outline" disabled={pending}>
            <Say k={pending ? "common.saving" : "common.save"} />
          </Button>
          <Link href="/shelf" className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}>
            <Say k="shelf.open" />
          </Link>
          <p role="status" className="text-muted-foreground empty:hidden">
            {done && <Say k="shelf.saved" />}
          </p>
        </div>
      </form>
    </details>
  );
}
