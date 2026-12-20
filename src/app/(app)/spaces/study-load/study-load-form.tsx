"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_MEETINGS,
  MAX_SUBJECTS,
  type Meeting,
  itemsToLines,
  looksLikeSubject,
  parseStudyLoad,
} from "@/lib/study-load";
import { DOT, SUBJECT_COLORS, type SubjectColor, nextColor } from "@/lib/subject-colors";
import type { PlainKey } from "@/lib/text";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { applyStudyLoad } from "./actions";

// A study load from a school portal is a small PDF. A long scan is still read, up to this.
const MAX_FILE = 10 * 1024 * 1024;
const MAX_PASTE = 20_000;

type Row = { keep: boolean; name: string; color: SubjectColor | null; meetings: Meeting[] };

// pdf.js uses the global `Iterator` as soon as it loads, and stops without it. Chrome
// before 122 and Safari before 18.4 do not have it, so no PDF could be read there.
function addIterator() {
  if ("Iterator" in globalThis) return;
  const Iterator = function () {};
  Iterator.prototype = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()));
  Object.defineProperty(globalThis, "Iterator", {
    value: Iterator,
    writable: true,
    configurable: true,
  });
}

// pdf.js loads only when a file is picked.
async function loadReader() {
  addIterator();
  const reader = await import("unpdf");
  // Loads pdf.js itself, so a failed download is not taken for a bad file.
  await reader.getResolvedPDFJS();
  return reader;
}

// Reads the PDF's text in the browser, so the file never leaves the device.
async function readPdf(
  { extractTextItems, getDocumentProxy }: Awaited<ReturnType<typeof loadReader>>,
  file: File,
): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  try {
    const { items } = await extractTextItems(pdf);
    return itemsToLines(items);
  } finally {
    await pdf.loadingTask.destroy();
  }
}

const EMPTY_MEETING: Meeting = { days: "", time: "", room: "" };

// True once the page's script runs, so a file picked before then is not lost.
const noChange = () => () => {};
const useReady = () => useSyncExternalStore(noChange, () => true, () => false);

// Pick the study load (or paste its subject list), check every row, then set up the
// subjects. Nothing is saved until the user confirms the rows.
export function StudyLoadForm({
  existing,
}: {
  existing: { name: string; color: SubjectColor | null }[];
}) {
  const [rows, setRows] = useState<Row[]>();
  const [problem, setProblem] = useState<PlainKey>();
  const [reading, setReading] = useState(false);
  const [pasted, setPasted] = useState("");
  const [done, setDone] = useState<number>();
  const { pending, error, save } = useSave();
  const id = useId();
  const t = useText();
  const ready = useReady();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setProblem(undefined);
      setDone(undefined);
      // The rows read from the study load go too, so they do not wait in a hidden page.
      setRows(undefined);
    },
    [],
  );

  const matchOf = (name: string) =>
    existing.find((space) => space.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase());

  function show(text: string, from: "pdf" | "paste") {
    if (text.trim().length === 0)
      return setProblem(from === "pdf" ? "load.noText" : "load.pasteEmpty");
    const subjects = parseStudyLoad(text);
    if (subjects.length === 0) return setProblem("load.noSubjects");
    const used: (string | null)[] = existing.map(({ color }) => color);
    setRows(
      subjects.map((subject) => {
        const title = subject.name || subject.code;
        const match = matchOf(title);
        const color = match?.color ?? nextColor(used);
        used.push(color);
        // A row with no class time and no units may be something else on the page.
        return { keep: looksLikeSubject(subject), name: title, color, meetings: subject.meetings };
      }),
    );
  }

  async function pickFile(file: File | undefined) {
    setProblem(undefined);
    setDone(undefined);
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return setProblem("load.notPdf");
    }
    if (file.size > MAX_FILE) return setProblem("load.tooBig");
    setReading(true);
    const reader = await loadReader().catch(() => undefined);
    try {
      if (reader) show(await readPdf(reader, file), "pdf");
      else setProblem("load.noReader");
    } catch {
      setProblem("load.unreadable");
    }
    setReading(false);
  }

  const change = (i: number, next: Partial<Row>) =>
    setRows(rows?.map((row, j) => (j === i ? { ...row, ...next } : row)));
  const changeMeeting = (i: number, m: number, next: Partial<Meeting>) =>
    change(i, {
      meetings: rows![i].meetings.map((meeting, n) =>
        n === m ? { ...meeting, ...next } : meeting,
      ),
    });

  if (done !== undefined) {
    return (
      <div role="status" className="space-y-3 rounded-xl bg-muted p-4">
        <p className="text-xl font-semibold">
          <Say k="load.done" args={[done]} />
        </p>
        <Link href="/spaces" className="font-semibold underline underline-offset-4">
          <Say k="load.seeSubjects" />
        </Link>
      </div>
    );
  }

  if (!rows) {
    return (
      <div className="space-y-8">
        <div className="space-y-2">
          <label htmlFor={`${id}-file`} className="block font-semibold">
            <Say k="load.file" />
          </label>
          <p id={`${id}-file-note`} className="text-muted-foreground">
            <Say k="load.fileNote" />
          </p>
          <Input
            id={`${id}-file`}
            type="file"
            accept="application/pdf,.pdf"
            aria-describedby={`${id}-file-note`}
            disabled={!ready || reading}
            onChange={(event) => pickFile(event.target.files?.[0])}
            className="h-auto py-3"
          />
          <p role="status" className="text-muted-foreground empty:hidden">
            {reading && <Say k="load.reading" />}
          </p>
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
              show(pasted, "paste");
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
  return (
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
                <label className="flex min-h-12 items-center gap-3 font-semibold">
                  <input
                    type="checkbox"
                    checked={row.keep}
                    onChange={(event) => change(i, { keep: event.target.checked })}
                    className="size-5 accent-primary"
                  />
                  <Say k="load.keep" />
                </label>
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
                    autoComplete="off"
                    className="bg-background"
                  />
                  {match && (
                    <p className="text-muted-foreground">
                      <Say k="load.updates" />
                    </p>
                  )}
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
                          maxLength={part === "days" ? 20 : 40}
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
                    variant="outline"
                    onClick={() => change(i, { meetings: [...row.meetings, EMPTY_MEETING] })}
                  >
                    <Say k="load.addTime" />
                  </Button>
                )}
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
        <Button variant="ghost" onClick={() => setRows(undefined)}>
          <Say k="load.startOver" />
        </Button>
      </div>
    </form>
  );
}
