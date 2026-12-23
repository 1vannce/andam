"use client";

import { useId, useState } from "react";
import { Download, type DownloadPiece } from "@/components/download";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Input } from "@/components/ui/input";
import type { Formulas } from "@/lib/formulas";
import type { PlainKey } from "@/lib/text";

type Props = {
  // The file's name, until the user changes it.
  name: string;
  // Its words, when it is not for one subject.
  words?: { title: PlainKey; intro: PlainKey; none: PlainKey };
  works: { id: string; title: string; piece: DownloadPiece }[];
  // The number shown when the subject has more works than that.
  more: number | null;
  formulas: Formulas;
};

const OF_SUBJECT = {
  title: "together.title",
  intro: "together.intro",
  none: "spaces.noWork",
} as const;

// Tick saved works in the order they go, then download them as one file. Nothing is
// saved: the order and the file name last only while the page is open.
export function Together({ name: firstName, words = OF_SUBJECT, works, more, formulas }: Props) {
  const [ticked, setTicked] = useState<string[]>([]);
  // A work deleted while this page was open drops out, so the numbers stay in a row.
  const picked = ticked.filter((pick) => works.some((work) => work.id === pick));
  const [name, setName] = useState(firstName);
  const id = useId();

  const toggle = (workId: string) =>
    setTicked((list) =>
      list.includes(workId) ? list.filter((pick) => pick !== workId) : [...list, workId],
    );
  const pieces = picked.flatMap((pick) => works.find((work) => work.id === pick)?.piece ?? []);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <PageTitle>
          <Say k={words.title} />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k={words.intro} />
        </p>
      </div>

      {/* min-w-0: a fieldset is as wide as its longest word, unless told otherwise. */}
      <fieldset className="min-w-0 space-y-2">
        <legend className="sr-only">
          <Say k={words.title} />
        </legend>
        {works.length === 0 && (
          <p className="text-muted-foreground">
            <Say k={words.none} />
          </p>
        )}
        <ul className="space-y-2">
          {works.map(({ id: workId, title }) => {
            const place = picked.indexOf(workId);
            return (
              <li key={workId}>
                <label className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
                  <input
                    type="checkbox"
                    checked={place >= 0}
                    onChange={() => toggle(workId)}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0 flex-1 break-words">{title}</span>
                  {place >= 0 && (
                    <span className="shrink-0 font-semibold tabular-nums">
                      <span aria-hidden>{place + 1}</span>
                      <span className="sr-only">
                        <Say k="together.place" args={[place + 1]} />
                      </span>
                    </span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
        {more !== null && (
          <p className="text-sm text-muted-foreground">
            <Say k="together.more" args={[more]} />
          </p>
        )}
      </fieldset>

      <div className="space-y-2">
        <label htmlFor={`${id}-name`} className="block font-semibold">
          <Say k="together.fileName" />
        </label>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={200}
          autoComplete="off"
          className="sm:w-96"
        />
      </div>

      <div className="space-y-2">
        <p role="status" className="font-semibold">
          {pieces.length > 0 ? (
            <Say k="together.picked" args={[pieces.length]} />
          ) : (
            <Say k="together.pickOne" />
          )}
        </p>
        {pieces.length > 0 && (
          <Download title={name.trim() || firstName} pieces={pieces} formulas={formulas} />
        )}
      </div>
    </div>
  );
}
