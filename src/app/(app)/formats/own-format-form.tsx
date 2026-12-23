"use client";

import { ArrowDownIcon, ArrowUpIcon, CheckIcon, PlusIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { DeleteButton } from "@/components/delete-button";
import { ErrorText } from "@/components/error-text";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { draftKey } from "@/lib/device-store";
import type { TemplateSection } from "@/lib/template-sections";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { useText } from "@/lib/use-text";
import { addOwnFormat, changeOwnFormat, deleteOwnFormat } from "./actions";
import { MAX_FORMAT_NAME, MAX_PARTS, MAX_RULE, MAX_RULES } from "./limits";
import { FormatCheck, type ChangeWhat } from "./new/format-check";
import {
  addEmpty,
  addReady,
  canPutHeader,
  hasHeading,
  headerLabels,
  headerOf,
  linesOf,
  problemOf,
  putHeader,
  takeHeader,
  toDraft,
  toggleLine,
  toSections,
  type FormatDraft,
  type Part,
  type Problem,
} from "./new/format-draft";
import { PartFields } from "./new/part-fields";
import { useFormatDraft } from "./new/use-format-draft";

// Whole parts to add with a tap and then change. Their text is in her language.
const READY_PARTS = [
  { title: "own.readyIntro", text: "own.readyIntroText" },
  { title: "own.readySteps", text: "own.readyStepsText" },
  { title: "own.readyQuestions", text: "own.readyQuestionsText" },
  { title: "own.readyConclusion", text: "own.readyConclusionText" },
] as const;
const READY_REMINDERS = ["own.remindEnglish", "own.remindSources"] as const;

// A format she makes herself, new or her own to change: its name, its parts in order
// and its reminders. `id` is set when changing one she made. `copyOf` is the name of the
// format a new one starts from, so its name can say it is a copy. With a `userId`, a new
// one stays on this device until it is saved, one draft for each format it can start from.
export function OwnFormatForm({
  id,
  userId,
  format,
  copyOf,
  sources,
  from,
}: {
  id?: string;
  userId?: string;
  format: { name: string; sections: TemplateSection[]; rules: string[] };
  copyOf?: string;
  sources?: { id: string; name: string }[];
  from?: string;
}) {
  const t = useText();
  const router = useRouter();
  const fieldId = useId();
  // "Name (my copy)", cut so it still fits the name box.
  const copyName = (of: string) => {
    const full = t("own.copyName", of);
    const over = full.length - MAX_FORMAT_NAME;
    return over > 0 ? t("own.copyName", of.slice(0, of.length - over).trimEnd()) : full;
  };
  const { draft, isKept, change, clear, clearSaved } = useFormatDraft(
    userId && !id ? draftKey(userId, "own", from ?? "new") : undefined,
    { ...toDraft(format), ...(copyOf ? { name: copyName(copyOf) } : {}) },
  );
  const { name, parts, rules, header } = draft;
  const [done, setDone] = useState(false);
  const { pending, error, save } = useSave();
  // Something was changed after the last save, so its error can be about what is fixed now.
  const [isOldError, setIsOldError] = useState(false);
  // The format whose paper is shown in place of the boxes. A copy, so what is saved from
  // there is what was shown, and the paper stays while the saved format opens.
  const [checking, setChecking] = useState<FormatDraft>();
  // Saved, and its page is on the way. A second tap must not save it again.
  const [opening, setOpening] = useState(false);
  // The part whose Remove was tapped once, when it has text to lose, and the same for all
  // of a kept draft.
  const [removing, setRemoving] = useState<number>();
  const [startingOver, setStartingOver] = useState(false);
  // What the server would refuse, found on the way to the check or a save.
  const [problem, setProblem] = useState<Problem>();
  const headerNow = headerOf(parts);

  const [start, setStart] = useState(from ?? "");
  // Where focus goes after a part moves, is added or is removed, so it is not lost. `far`
  // is for a place that can be out of sight.
  const focusNext = useRef<{ id: string; far?: boolean }>(undefined);
  useEffect(() => {
    if (!focusNext.current) return;
    const { id, far } = focusNext.current;
    focusNext.current = undefined;
    const field = document.getElementById(id);
    field?.focus({ preventScroll: far });
    if (far) field?.scrollIntoView({ block: "center" });
  });
  const headingOf = (key: number | undefined) => ({ id: `${fieldId}-${key}-part`, far: true });

  // After a change is saved, the page brings what is saved now, trimmed and with each
  // part's instructions on one line. The boxes show it.
  const stored = JSON.stringify(format);
  const [shown, setShown] = useState(stored);
  // Typed while a save was on its way, so the boxes hold more than what was saved.
  const [newer, setNewer] = useState(false);
  if (id && shown !== stored) {
    setShown(stored);
    setNewer(false);
    if (!newer) {
      change({ ...toDraft(format), header });
      // The keys start over, so these would point at another part.
      setRemoving(undefined);
      setProblem(undefined);
    }
  }

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setDone(false);
      setRemoving(undefined);
      setStartingOver(false);
      setProblem(undefined);
      setChecking(undefined);
      setOpening(false);
    },
    [],
  );
  // What was said or asked about the boxes as they were. Any change is a no to removing.
  const forget = () => {
    setDone(false);
    setRemoving(undefined);
    setStartingOver(false);
    setProblem(undefined);
    // The error of a save that is still on its way is not here yet, and must show.
    if (!pending) setIsOldError(true);
  };
  const edit = (next: Partial<typeof draft>) => {
    change({ ...draft, ...next });
    forget();
    if (pending) setNewer(true);
  };
  const changePart = (key: number, next: Partial<Part>) =>
    edit({ parts: parts.map((part) => (part.key === key ? ({ ...part, ...next } as Part) : part)) });
  const move = (from: number, to: number, button: "up" | "down") => {
    const next = [...parts];
    const [part] = next.splice(from, 1);
    next.splice(to, 0, part);
    edit({ parts: next });
    // At the top or bottom the pressed button turns off, so focus goes to the other one.
    const end = to === 0 || to === next.length - 1;
    const other = button === "up" ? "down" : "up";
    focusNext.current = { id: `${fieldId}-${part.key}-${end ? other : button}` };
  };
  const remove = (i: number) => {
    const { key, title, instructions } = parts[i];
    if ((title.trim() || instructions.trim()) && removing !== key) return setRemoving(key);
    const next = parts.filter((_, n) => n !== i);
    edit({ parts: next });
    const near = next[Math.min(i, next.length - 1)];
    if (near) {
      focusNext.current = {
        id: `${fieldId}-${near.key}-${near.blank === "saved" ? "down" : "title"}`,
      };
    }
  };

  // Says what the server would refuse at the box itself.
  const isReady = () => {
    const found = problemOf(draft);
    setProblem(found);
    if (!found) return true;
    const at = "key" in found ? `${found.key}-${found.box}` : found.box;
    focusNext.current = { id: `${fieldId}-${at}`, far: true };
    return false;
  };
  const check = () => {
    if (!isReady()) return;
    setDone(false);
    setChecking(draft);
  };
  const toForm = (what: ChangeWhat) => {
    setChecking(undefined);
    focusNext.current =
      typeof what === "number"
        ? headingOf(parts[what]?.key)
        : { id: `${fieldId}-${what}`, far: true };
  };

  const send = () => {
    // The check opens only for a format that is ready.
    if (!checking && !isReady()) return;
    const sent = checking ?? draft;
    setDone(false);
    setIsOldError(false);
    setNewer(false);
    const input = {
      name: sent.name,
      sections: toSections(sent.parts),
      rules: linesOf(sent.rules),
    };
    if (id) {
      save(() => changeOwnFormat({ id, ...input }), { onSaved: () => setDone(true) });
      return;
    }
    let added: string | undefined;
    save(
      async () => {
        const result = await addOwnFormat(input);
        added = result.id;
        return result;
      },
      {
        onSaved: () => {
          if (!added) return;
          // It is saved and opened, so the next visit starts over.
          setOpening(true);
          clearSaved(sent);
          router.push(`/fill/${added}`);
        },
      },
    );
  };

  const readyParts = READY_PARTS.filter(({ title }) => !hasHeading(parts, t(title)));

  return (
    <div className="space-y-8">
      {!checking && (
        <div className="space-y-2">
          <PageTitle>
            <Say k={id ? "own.editTitle" : "own.title"} />
          </PageTitle>
          {!id && (
            <p className="text-muted-foreground">
              <Say k="own.intro" />
            </p>
          )}
        </div>
      )}

      {sources && !checking && (
        <div className="space-y-2">
          <label htmlFor={`${fieldId}-from`} className="block font-semibold">
            <Say k="own.start" />
          </label>
          <div className="flex flex-wrap gap-2">
            <NativeSelect
              id={`${fieldId}-from`}
              value={start}
              onChange={(event) => setStart(event.target.value)}
              className="w-full bg-card sm:max-w-md"
            >
              <NativeSelectOption value="">{t("own.blank")}</NativeSelectOption>
              {sources.map((source) => (
                <NativeSelectOption key={source.id} value={source.id}>
                  {t("own.copyOf", source.name)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {/* A button, not the choice itself, so moving through the list keeps what is typed. */}
            <Button
              variant="outline"
              disabled={start === (from ?? "")}
              onClick={() => router.replace(start ? `/formats/new?from=${start}` : "/formats/new")}
            >
              <Say k="own.go" />
            </Button>
          </div>
        </div>
      )}

      <form
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          if (id || checking) send();
          else check();
        }}
      >
        {checking ? (
          <FormatCheck draft={checking} onChange={toForm} />
        ) : (
          <>
            <div className="space-y-2">
              <label htmlFor={`${fieldId}-name`} className="block font-semibold">
                <Say k="formats.name" />
              </label>
              <p id={`${fieldId}-name-note`} className="text-muted-foreground">
                <Say k="own.nameExample" />
              </p>
              <Input
                id={`${fieldId}-name`}
                aria-describedby={`${fieldId}-name-note ${fieldId}-name-error`}
                aria-invalid={problem?.box === "name"}
                value={name}
                onChange={(event) => edit({ name: event.target.value })}
                maxLength={MAX_FORMAT_NAME}
                required
                autoComplete="off"
                className="bg-card sm:max-w-md"
              />
              <div id={`${fieldId}-name-error`}>
                <ErrorText>{problem?.box === "name" && <Say k={problem.message} />}</ErrorText>
              </div>
            </div>

            <section className="space-y-4" aria-labelledby={`${fieldId}-parts`}>
              <div className="space-y-1">
                <h2 id={`${fieldId}-parts`} className="text-xl font-semibold">
                  <Say k="own.partsTitle" />
                </h2>
                <p className="text-muted-foreground">
                  <Say k="own.partsNote" />
                </p>
              </div>
              <div>
                <label className="flex min-h-12 items-center gap-3 font-semibold has-disabled:opacity-50">
                  <input
                    type="checkbox"
                    checked={headerNow !== undefined}
                    disabled={!headerNow && !canPutHeader(parts, header)}
                    aria-describedby={`${fieldId}-header-note`}
                    onChange={(event) => {
                      if (event.target.checked) return edit({ parts: putHeader(parts, header) });
                      edit({ parts: takeHeader(parts), header: headerNow });
                    }}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <Say k="own.header" />
                </label>
                <p id={`${fieldId}-header-note`} className="pl-8 text-sm text-muted-foreground">
                  <Say k="own.headerNote" args={[headerLabels(headerNow ?? header)]} />
                </p>
              </div>
              <ol className="space-y-4">
                {parts.map((part, i) => {
                  const at = `${fieldId}-${part.key}`;
                  return (
                    <li
                      key={part.key}
                      className="space-y-4 rounded-xl border border-border bg-card p-4"
                    >
                      <h3 id={`${at}-part`} tabIndex={-1} className="font-semibold outline-none">
                        <Say k="own.part" args={[i + 1]} />
                      </h3>
                      {part.blank === "saved" ? (
                        <div className="space-y-1">
                          <p className="font-semibold">{part.title}</p>
                          <p className="text-muted-foreground">
                            <Say k="own.savedNote" args={[part.fields.join(", ")]} />
                          </p>
                        </div>
                      ) : (
                        <PartFields
                          id={at}
                          part={part}
                          problem={problem && "key" in problem && problem.key === part.key ? problem : undefined}
                          onChange={(next) => changePart(part.key, next)}
                        />
                      )}
                      <div className="-ml-3 flex flex-wrap items-center">
                        <Button
                          variant="ghost"
                          className="size-12 p-0"
                          disabled={i === 0}
                          id={`${at}-up`}
                          aria-label={t("own.moveUpNamed", i + 1)}
                          onClick={() => move(i, i - 1, "up")}
                        >
                          <ArrowUpIcon aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          className="size-12 p-0"
                          disabled={i === parts.length - 1}
                          id={`${at}-down`}
                          aria-label={t("own.moveDownNamed", i + 1)}
                          onClick={() => move(i, i + 1, "down")}
                        >
                          <ArrowDownIcon aria-hidden />
                        </Button>
                        {/* Away from the arrows, so a missed tap does not remove the part. */}
                        <Button
                          variant={removing === part.key ? "destructive" : "ghost"}
                          className="ml-auto px-3"
                          disabled={parts.length === 1}
                          aria-label={t(
                            removing === part.key ? "own.removeSureNamed" : "own.removeNamed",
                            i + 1,
                          )}
                          onClick={() => remove(i)}
                        >
                          <Say k={removing === part.key ? "own.removeSure" : "own.remove"} />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ol>
              {parts.length < MAX_PARTS && (
                <div className="space-y-3">
                  {readyParts.length > 0 && (
                    <div role="group" aria-labelledby={`${fieldId}-ready`} className="space-y-2">
                      <p id={`${fieldId}-ready`} className="font-semibold">
                        <Say k="own.ready" />
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {readyParts.map(({ title, text }) => (
                          <Button
                            key={title}
                            variant="outline"
                            onClick={() => {
                              const added = addReady(parts, { title: t(title), instructions: t(text) });
                              edit({ parts: added.parts });
                              focusNext.current = headingOf(added.key);
                            }}
                          >
                            <PlusIcon aria-hidden data-icon="inline-start" />
                            <Say k={title} />
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                  <Button variant="outline" onClick={() => edit({ parts: addEmpty(parts) })}>
                    <PlusIcon aria-hidden data-icon="inline-start" />
                    <Say k="own.addPart" />
                  </Button>
                </div>
              )}
            </section>

            <div className="space-y-2">
              <label htmlFor={`${fieldId}-rules`} className="block font-semibold">
                <Say k="own.rules" />
              </label>
              <p id={`${fieldId}-rules-note`} className="text-muted-foreground">
                <Say k="formats.rulesNote" />
              </p>
              <div role="group" aria-label={t("own.remind")} className="flex flex-wrap gap-2">
                {READY_REMINDERS.map((reminder) => {
                  const isOn = linesOf(rules).includes(t(reminder));
                  return (
                    <Button
                      key={reminder}
                      variant="outline"
                      aria-pressed={isOn}
                      className={cn(
                        WRAPPING,
                        "aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-foreground",
                      )}
                      onClick={() => edit({ rules: toggleLine(rules, t(reminder)) })}
                    >
                      {isOn ? (
                        <CheckIcon aria-hidden data-icon="inline-start" />
                      ) : (
                        <PlusIcon aria-hidden data-icon="inline-start" />
                      )}
                      <Say k={reminder} />
                    </Button>
                  );
                })}
              </div>
              <Textarea
                id={`${fieldId}-rules`}
                aria-describedby={`${fieldId}-rules-note ${fieldId}-rules-error`}
                aria-invalid={problem?.box === "rules"}
                value={rules}
                onChange={(event) => edit({ rules: event.target.value })}
                maxLength={(MAX_RULE + 1) * MAX_RULES}
                rows={6}
                className="bg-card"
              />
              <div id={`${fieldId}-rules-error`}>
                <ErrorText>{problem?.box === "rules" && <Say k={problem.message} />}</ErrorText>
              </div>
            </div>
          </>
        )}

        <ErrorText>{!isOldError && error}</ErrorText>
        <div className="flex flex-wrap items-center gap-4">
          {/* Each has its own key, so a second tap cannot land on a button that changed. */}
          {id || checking ? (
            <Button key="save" type="submit" disabled={pending || opening}>
              <Say k={pending || opening ? "common.saving" : id ? "own.saveChanges" : "own.save"} />
            </Button>
          ) : (
            <Button key="look" type="submit">
              <Say k="own.look" />
            </Button>
          )}
          {checking ? (
            <Button key="back" variant="outline" onClick={() => toForm("name")}>
              <Say k="own.toParts" />
            </Button>
          ) : (
            id && (
              <Button
                key="look-second"
                variant="outline"
                onClick={(event) => {
                  if (event.currentTarget.closest("form")?.reportValidity()) check();
                }}
              >
                <Say k="own.look" />
              </Button>
            )
          )}
          {id && (
            <Link
              href={`/fill/${id}`}
              className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}
            >
              <Say k="formats.use" />
            </Link>
          )}
          <p role="status" className="text-muted-foreground empty:hidden">
            {done && <Say k="formats.saved" />}
          </p>
        </div>
      </form>

      {isKept && !checking && (
        <section className="space-y-2 border-t border-border pt-6">
          <p className="text-muted-foreground">
            <Say k="note.kept" />
          </p>
          <Button
            variant={startingOver ? "destructive" : "outline"}
            onClick={() => {
              if (!startingOver) return setStartingOver(true);
              clear();
              forget();
              focusNext.current = { id: `${fieldId}-name`, far: true };
            }}
          >
            <Say k={startingOver ? "own.startOverSure" : "load.startOver"} />
          </Button>
        </section>
      )}

      {id && (
        <section className="space-y-2 border-t border-border pt-6">
          <p className="text-muted-foreground">
            <Say k="own.deleteNote" />
          </p>
          <DeleteButton action={() => deleteOwnFormat({ id })} />
        </section>
      )}
    </div>
  );
}
