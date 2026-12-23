"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from "@phosphor-icons/react/ssr";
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
import type { TemplateSection } from "@/lib/template-sections";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { useText } from "@/lib/use-text";
import { addOwnFormat, changeOwnFormat, deleteOwnFormat } from "./actions";
import {
  MAX_FORMAT_NAME,
  MAX_PART_INSTRUCTIONS,
  MAX_PART_TITLE,
  MAX_PARTS,
  MAX_RULE,
  MAX_RULES,
} from "./limits";

// Who fills a part: the AI, or the user with her own data or photos. A part filled
// with saved details only comes from a copy, so it is shown, not picked.
type FilledBy = "ai" | "result" | "file";
type Part = { key: number; title: string; instructions: string } & (
  | { blank: FilledBy }
  | { blank: "saved"; fields: string[] }
);

const FILLED_BY = { ai: "own.byAi", result: "own.byResult", file: "own.byFile" } as const;

const toParts = (sections: TemplateSection[]): Part[] =>
  sections.map((section, key) =>
    section.blank === "saved"
      ? { key, ...section }
      : {
          key,
          title: section.title,
          instructions: section.instructions,
          blank: section.blank ?? "ai",
        },
  );

const toSections = (parts: Part[]): TemplateSection[] =>
  parts.map((part) =>
    part.blank === "saved"
      ? { title: part.title, instructions: part.instructions, blank: "saved", fields: part.fields }
      : part.blank === "ai"
        ? { title: part.title, instructions: part.instructions }
        : { title: part.title, instructions: part.instructions, blank: part.blank },
  );

// A format she makes herself, new or her own to change: its name, its parts in order
// and its rules. `id` is set when changing one she made. `copyOf` is the name of the
// format a new one starts from, so its name can say it is a copy.
export function OwnFormatForm({
  id,
  format,
  copyOf,
  sources,
  from,
}: {
  id?: string;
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
  const firstName = copyOf ? copyName(copyOf) : format.name;
  const [name, setName] = useState(firstName);
  const [parts, setParts] = useState(() => toParts(format.sections));
  const [nextKey, setNextKey] = useState(format.sections.length);
  const [rules, setRules] = useState(format.rules.join("\n"));
  const [done, setDone] = useState(false);
  const { pending, error, save } = useSave();
  // The part whose Remove was tapped once, when it has text to lose.
  const [removing, setRemoving] = useState<number>();

  const [start, setStart] = useState(from ?? "");
  // Where focus goes after a part moves or is removed, so it is not lost.
  const focusNext = useRef<string>(undefined);
  useEffect(() => {
    if (!focusNext.current) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = undefined;
  });

  // After a change is saved, the page brings what is saved now, trimmed and with each
  // part's instructions on one line. The boxes show it.
  const stored = JSON.stringify(format);
  const [shown, setShown] = useState(stored);
  // Typed while a save was on its way, so the boxes hold more than what was saved.
  const [newer, setNewer] = useState(false);
  // The same, for the end of adding a new format.
  const typedSince = useRef(false);
  if (id && shown !== stored) {
    setShown(stored);
    setNewer(false);
    if (!newer) {
      setName(format.name);
      setParts(toParts(format.sections));
      setNextKey(format.sections.length);
      // The keys start over, so this would point at another part.
      setRemoving(undefined);
      setRules(format.rules.join("\n"));
    }
  }

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setDone(false);
      setRemoving(undefined);
    },
    [],
  );
  // Any change is a no to removing.
  const typed = () => {
    setDone(false);
    setRemoving(undefined);
    if (!pending) return;
    setNewer(true);
    typedSince.current = true;
  };
  // A new format is saved and opened, so the next visit starts over.
  const startOver = () => {
    setName(firstName);
    setParts(toParts(format.sections));
    setRules(format.rules.join("\n"));
  };
  const change = (key: number, next: Partial<Part>) => {
    setParts(parts.map((part) => (part.key === key ? ({ ...part, ...next } as Part) : part)));
    typed();
  };
  const move = (from: number, to: number, button: "up" | "down") => {
    const next = [...parts];
    const [part] = next.splice(from, 1);
    next.splice(to, 0, part);
    setParts(next);
    typed();
    // At the top or bottom the pressed button turns off, so focus goes to the other one.
    const end = to === 0 || to === next.length - 1;
    const other = button === "up" ? "down" : "up";
    focusNext.current = `${fieldId}-${part.key}-${end ? other : button}`;
  };
  const remove = (i: number) => {
    const { key, title, instructions } = parts[i];
    if ((title.trim() || instructions.trim()) && removing !== key) return setRemoving(key);
    const next = parts.filter((_, n) => n !== i);
    setParts(next);
    typed();
    const near = next[Math.min(i, next.length - 1)];
    if (near)
      focusNext.current = `${fieldId}-${near.key}-${near.blank === "saved" ? "down" : "title"}`;
  };

  return (
    <div className="space-y-8">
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

      {sources && (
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
          setDone(false);
          setNewer(false);
          typedSince.current = false;
          const input = { name, sections: toSections(parts), rules: rules.split("\n") };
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
                // What was typed since stays on the kept page.
                if (!typedSince.current) startOver();
                router.push(`/fill/${added}`);
              },
            },
          );
        }}
      >
        <div className="space-y-2">
          <label htmlFor={`${fieldId}-name`} className="block font-semibold">
            <Say k="formats.name" />
          </label>
          <Input
            id={`${fieldId}-name`}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              typed();
            }}
            maxLength={MAX_FORMAT_NAME}
            required
            autoComplete="off"
            className="bg-card sm:max-w-md"
          />
        </div>

        <section className="space-y-4" aria-labelledby={`${fieldId}-parts`}>
          <div className="space-y-1">
            <h2 id={`${fieldId}-parts`} className="text-xl font-semibold">
              <Say k="fill.parts" />
            </h2>
            <p className="text-muted-foreground">
              <Say k="own.partsNote" />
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
                  <h3 className="font-semibold">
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
                    <>
                      <div className="space-y-1">
                        <label htmlFor={`${at}-title`} className="block text-sm font-semibold">
                          <Say k="own.partTitle" />
                        </label>
                        <Input
                          id={`${at}-title`}
                          value={part.title}
                          onChange={(event) => change(part.key, { title: event.target.value })}
                          maxLength={MAX_PART_TITLE}
                          required
                          autoComplete="off"
                          className="bg-background"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor={`${at}-by`} className="block text-sm font-semibold">
                          <Say k="own.filledBy" />
                        </label>
                        <NativeSelect
                          id={`${at}-by`}
                          value={part.blank}
                          onChange={(event) =>
                            change(part.key, { blank: event.target.value as FilledBy })
                          }
                          className="w-full bg-background sm:w-72"
                        >
                          {(Object.keys(FILLED_BY) as FilledBy[]).map((by) => (
                            <NativeSelectOption key={by} value={by}>
                              {t(FILLED_BY[by])}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor={`${at}-what`} className="block text-sm font-semibold">
                          <Say k="own.instructions" />
                        </label>
                        <Textarea
                          id={`${at}-what`}
                          value={part.instructions}
                          onChange={(event) =>
                            change(part.key, { instructions: event.target.value })
                          }
                          maxLength={MAX_PART_INSTRUCTIONS}
                          required
                          rows={3}
                          className="bg-background"
                        />
                      </div>
                    </>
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
            <Button
              variant="outline"
              onClick={() => {
                setParts([...parts, { key: nextKey, title: "", instructions: "", blank: "ai" }]);
                setNextKey(nextKey + 1);
                typed();
              }}
            >
              <PlusIcon aria-hidden data-icon="inline-start" />
              <Say k="own.addPart" />
            </Button>
          )}
        </section>

        <div className="space-y-2">
          <label htmlFor={`${fieldId}-rules`} className="block font-semibold">
            <Say k="formats.rules" />
          </label>
          <p id={`${fieldId}-rules-note`} className="text-muted-foreground">
            <Say k="formats.rulesNote" />
          </p>
          <Textarea
            id={`${fieldId}-rules`}
            aria-describedby={`${fieldId}-rules-note`}
            value={rules}
            onChange={(event) => {
              setRules(event.target.value);
              typed();
            }}
            maxLength={(MAX_RULE + 1) * MAX_RULES}
            rows={6}
            className="bg-card"
          />
        </div>

        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending}>
            <Say k={pending ? "common.saving" : id ? "own.saveChanges" : "own.save"} />
          </Button>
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
