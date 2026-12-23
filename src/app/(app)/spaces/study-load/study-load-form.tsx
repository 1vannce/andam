"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useId, useLayoutEffect, useState, type ReactNode } from "react";
import { ErrorText } from "@/components/error-text";
import { FilePicker } from "@/components/file-picker";
import { Say } from "@/components/say";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { isReadable } from "@/lib/class-times";
import { findDetails, type Found } from "@/lib/details-reader";
import { reviewDetails } from "@/lib/details-review";
import { itemsToLines, type Piece } from "@/lib/page-lines";
import {
  MAX_MEETINGS,
  MAX_SUBJECTS,
  type Meeting,
  looksLikeSubject,
  readStudyLoad,
  titleCase,
} from "@/lib/study-load";
import { DOT, SUBJECT_COLORS, type SubjectColor, nextColor } from "@/lib/subject-colors";
import type { PlainKey } from "@/lib/text";
import { useFileReader } from "@/lib/use-file-reader";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { DetailsReview, type DetailsPlace } from "../../settings/details-review";
import { applyStudyLoad } from "./actions";

const MAX_PASTE = 20_000;

type Row = {
  keep: boolean;
  name: string;
  color: SubjectColor | null;
  meetings: Meeting[];
  // The name as read, when it is in capitals and can be in Title Case instead.
  caps?: string;
  // Its fields show. They start open when something needs a look.
  open: boolean;
};

// A row with no name, or with a class time that would show on no day.
const needsLook = (name: string, meetings: Meeting[]) =>
  !name.trim() || meetings.some((meeting) => !isReadable(meeting));

const EMPTY_MEETING: Meeting = { days: "", time: "", room: "" };

// "MW 7:30-9:00 AM, NGE 301"
const timeLine = ({ days, time, room }: Meeting) =>
  [`${days} ${time}`.trim(), room.trim()].filter(Boolean).join(", ");

// A pasted list, one line under the other, as a page would have it.
const asPage = (text: string): Piece[] =>
  text.split(/\r?\n/).map((str, i) => ({ str, x: 0, y: -20 * i, fontSize: 10 }));

// Pick the study load (or paste its subject list), check every row, then set up the
// subjects. The name, program, section and semester on it can fill the saved details in
// Settings too. Nothing is saved until the user confirms it.
export function StudyLoadForm({
  existing,
  settings,
}: {
  existing: { name: string; color: SubjectColor | null }[];
  settings: DetailsPlace;
}) {
  const [rows, setRows] = useState<Row[]>();
  // What the file did not give. The lines are only shown here, and never sent.
  const [missed, setMissed] = useState<{ merged: boolean; unread: string[] }>();
  const [inTitleCase, setInTitleCase] = useState(false);
  const [problem, setProblem] = useState<PlainKey>();
  const reader = useFileReader();
  const [pasted, setPasted] = useState("");
  const [done, setDone] = useState<number>();
  // Saved details found on the study load, checked and saved on their own.
  const [found, setFound] = useState<Found[]>();
  const [filled, setFilled] = useState(false);
  const { pending, error, save } = useSave();
  const id = useId();
  const t = useText();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setProblem(undefined);
      setDone(undefined);
      // The rows read from the study load go too, so they do not wait in a hidden page.
      setRows(undefined);
      setMissed(undefined);
      setFound(undefined);
      setFilled(false);
    },
    [],
  );

  const matchOf = (name: string) =>
    existing.find((space) => space.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase());

  function show(pages: Piece[][]) {
    const text = itemsToLines(pages);
    const { subjects, unread, merged } = readStudyLoad(text);
    if (subjects.length === 0) return setProblem("load.noSubjects");
    setMissed({ merged, unread });
    setInTitleCase(false);
    const used: (string | null)[] = existing.map(({ color }) => color);
    setRows(
      subjects.map((subject) => {
        const title = subject.name || subject.code;
        const match = matchOf(title);
        const color = match?.color ?? nextColor(used);
        used.push(color);
        // A row with no class time and no units may be something else on the page.
        return {
          keep: looksLikeSubject(subject),
          name: title,
          color,
          meetings: subject.meetings,
          open: needsLook(title, subject.meetings),
          // A code standing in for a name stays as it is.
          caps: subject.name && titleCase(title) !== title ? title : undefined,
        };
      }),
    );
    const details = findDetails(pages, "load", settings.labels);
    const { rows } = reviewDetails({ found: details, kind: "load", ...settings });
    setFound(rows.length > 0 ? details : undefined);
    setFilled(false);
  }

  const change = (i: number, next: Partial<Row>) =>
    setRows(rows?.map((row, j) => (j === i ? { ...row, ...next } : row)));
  const changeMeeting = (i: number, m: number, next: Partial<Meeting>) =>
    change(i, {
      meetings: rows![i].meetings.map((meeting, n) =>
        n === m ? { ...meeting, ...next } : meeting,
      ),
    });

  // Only names still as read, or as this wrote them. One the user typed stays.
  function changeCase(on: boolean) {
    setInTitleCase(on);
    setRows(
      rows?.map((row) => {
        if (!row.caps) return row;
        const [from, to] = on ? [row.caps, titleCase(row.caps)] : [titleCase(row.caps), row.caps];
        return row.name === from ? { ...row, name: to } : row;
      }),
    );
  }

  // Kept in the same place on the page, so it stays as it is while the subjects are set up.
  const withDetails = (main: ReactNode) => (
    <div className="space-y-8">
      {main}
      {found && (
        <section className="space-y-4 rounded-xl bg-muted p-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">
              <Say k="read.alsoTitle" />
            </h2>
            <p className="text-muted-foreground">
              <Say k="read.alsoText" />
            </p>
          </div>
          <DetailsReview
            found={found}
            kind="load"
            place={settings}
            onSaved={() => {
              setFound(undefined);
              setFilled(true);
            }}
            onCancel={() => setFound(undefined)}
          />
        </section>
      )}
      <p role="status" className="text-muted-foreground empty:hidden">
        {filled && <Say k="read.savedInSettings" />}
      </p>
    </div>
  );

  if (done !== undefined) {
    return withDetails(
      <div role="status" className="space-y-3 rounded-xl bg-muted p-4">
        <p className="text-xl font-semibold">
          <Say k="load.done" args={[done]} />
        </p>
        {/* The main step, unless the details below are still to be checked. */}
        <Link
          href="/spaces"
          className={cn(buttonVariants({ variant: found ? "outline" : "default" }), WRAPPING)}
        >
          <Say k="load.seeSubjects" />
        </Link>
      </div>,
    );
  }

  if (!rows) {
    return (
      <div className="space-y-8">
        <div className="space-y-2">
          <label id={`${id}-file-label`} htmlFor={`${id}-file`} className="block font-semibold">
            <Say k="load.file" />
          </label>
          <p id={`${id}-file-note`} className="text-muted-foreground">
            <Say k="load.fileNote" />
          </p>
          <FilePicker
            id={`${id}-file`}
            labelId={`${id}-file-label`}
            describedBy={`${id}-file-note`}
            reader={reader}
            onPick={(files) => {
              setProblem(undefined);
              setDone(undefined);
              reader.read(files, show);
            }}
          />
          <p role="alert" className="text-destructive empty:hidden">
            {problem && <Say k={problem} />}
          </p>
        </div>
        <details className="space-y-2">
          <summary className="min-h-12 cursor-pointer py-3 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <Say k="load.paste" />
          </summary>
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              setProblem(undefined);
              reader.stop();
              if (pasted.trim()) show([asPage(pasted)]);
              else setProblem("load.pasteEmpty");
            }}
          >
            <label htmlFor={`${id}-paste`} className="block text-muted-foreground">
              <Say k="load.pasteNote" />
            </label>
            <Textarea
              id={`${id}-paste`}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              maxLength={MAX_PASTE}
              rows={6}
              className="bg-card"
            />
            <Button type="submit" variant="outline">
              <Say k="load.read" />
            </Button>
          </form>
        </details>
      </div>
    );
  }

  const kept = rows.filter((row) => row.keep);
  // Rows with the same name are set up as one subject.
  const count = new Set(kept.map(({ name }) => name.trim().toLocaleLowerCase())).size;
  return withDetails(
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        save(
          () =>
            applyStudyLoad({
              subjects: kept.map(({ name, color, meetings }) => ({ name, color, meetings })),
            }),
          { onSaved: () => setDone(count) },
        );
      }}
    >
      <p className="text-muted-foreground">
        <Say k="load.check" />
      </p>
      {missed && (missed.merged || missed.unread.length > 0) && (
        <div className="space-y-2 rounded-xl bg-muted p-4">
          {missed.merged && (
            <p className="font-semibold">
              <Say k="load.merged" />
            </p>
          )}
          {missed.unread.length > 0 && (
            <>
              <p className="font-semibold">
                <Say k="load.unread" args={[missed.unread.length]} />
              </p>
              <p className="text-muted-foreground">
                <Say k="load.unreadNote" />
              </p>
              <ul className="space-y-1 text-sm break-words">
                {missed.unread.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {rows.some(({ caps }) => caps) && (
        <label className="flex min-h-12 items-center gap-3 font-semibold">
          <input
            type="checkbox"
            checked={inTitleCase}
            onChange={(event) => changeCase(event.target.checked)}
            className="size-5 shrink-0 accent-primary"
          />
          <Say k="load.titleCase" />
        </label>
      )}
      <ol className="space-y-4">
        {rows.map((row, i) => {
          const match = matchOf(row.name);
          return (
            <li key={i}>
              <fieldset
                className={cn(
                  "min-w-0 space-y-3 rounded-xl border border-border bg-card p-4",
                  !row.keep && "opacity-60",
                )}
              >
                <legend className="sr-only">{row.name}</legend>
                <div>
                  <label className="flex min-h-12 min-w-0 items-center gap-3 font-semibold">
                    <input
                      type="checkbox"
                      checked={row.keep}
                      onChange={(event) => change(i, { keep: event.target.checked })}
                      className="size-5 shrink-0 accent-primary"
                    />
                    {row.color && (
                      <span
                        aria-hidden
                        className={cn("size-3 shrink-0 rounded-full", DOT[row.color])}
                      />
                    )}
                    <span className="min-w-0 wrap-anywhere">
                      <span className="sr-only">
                        <Say k="load.keep" />{" "}
                      </span>
                      {row.name}
                    </span>
                  </label>
                  <p className="pl-8 text-sm text-muted-foreground wrap-anywhere">
                    {row.meetings.map(timeLine).filter(Boolean).join("; ") || (
                      <Say k="load.noTime" />
                    )}
                  </p>
                </div>
                {match && (
                  <p className="text-muted-foreground">
                    <Say k="load.updates" />
                  </p>
                )}
                <details
                  open={row.open}
                  onToggle={(event) => {
                    const { open } = event.currentTarget;
                    // By the newest rows, since several can open at once.
                    setRows((now) => now?.map((other, j) => (j === i ? { ...other, open } : other)));
                  }}
                >
                  <summary className="min-h-12 cursor-pointer rounded-lg py-3 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
                    <Say k="load.change" />
                    <span className="sr-only">: {row.name}</span>
                  </summary>
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <label htmlFor={`${id}-name-${i}`} className="block font-semibold">
                        <Say k="load.name" />
                      </label>
                      <Input
                        id={`${id}-name-${i}`}
                        value={row.name}
                        onChange={(event) => change(i, { name: event.target.value })}
                        maxLength={80}
                        required={row.keep}
                        // A closed box would keep the browser from pointing at it.
                        onInvalid={(event) => {
                          const fold = event.currentTarget.closest("details");
                          if (fold) fold.open = true;
                        }}
                        autoComplete="off"
                        className="bg-background"
                      />
                    </div>
                    {!match?.color && (
                      <div className="space-y-2">
                        <label
                          htmlFor={`${id}-color-${i}`}
                          className="flex items-center gap-2 font-semibold"
                        >
                          {row.color && (
                            <span aria-hidden className={cn("size-3 rounded-full", DOT[row.color])} />
                          )}
                          <Say k="color.title" />
                        </label>
                        <NativeSelect
                          id={`${id}-color-${i}`}
                          value={row.color ?? ""}
                          onChange={(event) =>
                            change(i, { color: (event.target.value || null) as SubjectColor | null })
                          }
                          className="w-full bg-background sm:w-56"
                        >
                          {SUBJECT_COLORS.map((color) => (
                            <NativeSelectOption key={color} value={color}>
                              {t(`color.${color}`)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </div>
                    )}
                    {row.meetings.map((meeting, m) => (
                      <div key={m} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                        {(["days", "time", "room"] as const).map((part) => (
                          <div key={part} className="space-y-1">
                            <label
                              htmlFor={`${id}-${i}-${m}-${part}`}
                              className="block text-sm font-semibold"
                            >
                              <Say k={`load.${part}`} />
                            </label>
                            <Input
                              id={`${id}-${i}-${m}-${part}`}
                              value={meeting[part]}
                              onChange={(event) => changeMeeting(i, m, { [part]: event.target.value })}
                              maxLength={40}
                              autoComplete="off"
                              className="bg-background"
                            />
                          </div>
                        ))}
                        <Button
                          variant="ghost"
                          aria-label={t("load.removeTimeNamed", m + 1)}
                          onClick={() =>
                            change(i, { meetings: row.meetings.filter((_, n) => n !== m) })
                          }
                        >
                          <Say k="load.removeTime" />
                        </Button>
                      </div>
                    ))}
                    {row.meetings.length < MAX_MEETINGS && (
                      <Button
                        variant="gray"
                        onClick={() => change(i, { meetings: [...row.meetings, EMPTY_MEETING] })}
                      >
                        <PlusIcon aria-hidden data-icon="inline-start" />
                        <Say k="load.addTime" />
                      </Button>
                    )}
                  </div>
                </details>
              </fieldset>
            </li>
          );
        })}
      </ol>
      {rows.length < MAX_SUBJECTS && (
        <Button
          variant="outline"
          onClick={() =>
            setRows([
              ...rows,
              {
                keep: true,
                name: "",
                color: nextColor([
                  ...existing.map(({ color }) => color),
                  ...rows.map(({ color }) => color),
                ]),
                meetings: [EMPTY_MEETING],
                open: true,
              },
            ])
          }
        >
          <Say k="load.addSubject" />
        </Button>
      )}
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending || count === 0}>
          {pending ? <Say k="common.saving" /> : <Say k="load.setUp" args={[count]} />}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setRows(undefined);
            setMissed(undefined);
            setFound(undefined);
            setFilled(false);
          }}
        >
          <Say k="load.startOver" />
        </Button>
      </div>
    </form>,
  );
}
