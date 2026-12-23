"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { useText } from "@/lib/use-text";
import { readNotes } from "../../../items/actions";

export type NoteChoice = { id: string; title: string; spaceId: string | null };

// Which of these notes are ticked, and their text, which loads once a note is ticked.
export function usePickedNotes(notes: NoteChoice[], first: string[] = []) {
  const [ids, setIds] = useState(first);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);

  // Only what is on the list now: another subject, or a note deleted since, leaves some out.
  const ticked = notes.filter(({ id }) => ids.includes(id));
  const missing = ticked
    .filter(({ id }) => texts[id] === undefined)
    .map(({ id }) => id)
    .join();

  // Next.js keeps this page in memory after leaving it, and a note may be edited there.
  // So the texts load again when the page is back.
  useLayoutEffect(
    () => () => {
      setTexts({});
      setFailed(false);
    },
    [],
  );

  useEffect(() => {
    if (!missing) return;
    let old = false;
    const wanted = missing.split(",");
    readNotes(wanted)
      .catch(() => null)
      .then((rows) => {
        if (old) return;
        const found = new Map(rows?.map(({ id, text }) => [id, text]));
        setTexts((texts) => ({ ...texts, ...Object.fromEntries(found) }));
        // One that did not load is unticked, so the prompt never leaves it out unseen.
        setIds((ids) => ids.filter((id) => !wanted.includes(id) || found.has(id)));
        if (wanted.some((id) => !found.has(id))) setFailed(true);
      });
    return () => {
      old = true;
    };
  }, [missing]);

  return {
    notes,
    ids,
    loading: missing !== "",
    failed,
    loaded: ticked.flatMap(({ id, title }) =>
      texts[id] === undefined ? [] : [{ title, text: texts[id] }],
    ),
    drop(dropped: string[]) {
      setFailed(false);
      setIds((ids) => ids.filter((id) => !dropped.includes(id)));
    },
    add(added: string[]) {
      setFailed(false);
      setIds((ids) => [...new Set([...ids, ...added])]);
    },
    pick(id: string, on: boolean) {
      setFailed(false);
      setIds(on ? [...ids, id] : ids.filter((other) => other !== id));
    },
  };
}

// The user's own notes, to tick for the prompt. Shows nothing when there are none.
export function PickNotes({
  picked,
  onPick,
}: {
  picked: ReturnType<typeof usePickedNotes>;
  onPick: () => void;
}) {
  const { notes, ids, loading, failed, pick } = picked;
  const t = useText();
  const [open, setOpen] = useState(false);
  if (notes.length === 0) return null;
  return (
    <div className="space-y-2">
      {/* Closed until wanted, and open while a note is ticked. */}
      <details
        open={open || ids.length > 0}
        onToggle={(event) => setOpen(event.currentTarget.open)}
      >
        <summary className="min-h-12 cursor-pointer rounded-lg py-3 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
          <Say k="fill.notes" />
        </summary>
        <fieldset className="min-w-0 space-y-3">
          <legend className="sr-only">
            <Say k="fill.notes" />
          </legend>
          <p className="text-sm text-muted-foreground">
            <Say k="fill.notesText" />
          </p>
          <ul className="space-y-1">
            {notes.map(({ id, title }) => (
              <li key={id}>
                <label className="flex min-h-12 min-w-0 items-center gap-3 wrap-anywhere">
                  <input
                    type="checkbox"
                    checked={ids.includes(id)}
                    onChange={(event) => {
                      pick(id, event.target.checked);
                      onPick();
                    }}
                    className="size-5 shrink-0 accent-primary"
                  />
                  {title}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </details>
      <p role="status" className="text-muted-foreground empty:hidden">
        {loading && <Say k="fill.notesLoading" />}
      </p>
      <ErrorText>{failed ? t("fill.notesFailed") : undefined}</ErrorText>
    </div>
  );
}
