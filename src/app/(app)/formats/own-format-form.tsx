"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState } from "react";
import { DeleteButton } from "@/components/delete-button";
import { ErrorText } from "@/components/error-text";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { TemplateSection } from "@/lib/template-sections";
import { useSave } from "@/lib/use-save";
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
  const [name, setName] = useState(copyOf ? t("own.copyName", copyOf) : format.name);
  const [parts, setParts] = useState(() => toParts(format.sections));
  const [nextKey, setNextKey] = useState(format.sections.length);
  const [rules, setRules] = useState(format.rules.join("\n"));
  const [done, setDone] = useState(false);
  const { pending, error, save } = useSave();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setDone(false), []);
  const typed = () => setDone(false);
  // A new format is saved and opened, so the next visit starts over.
  const startOver = () => {
    setName(copyOf ? t("own.copyName", copyOf) : format.name);
    setParts(toParts(format.sections));
    setRules(format.rules.join("\n"));
  };
  const change = (key: number, next: Partial<Part>) => {
    setParts(parts.map((part) => (part.key === key ? ({ ...part, ...next } as Part) : part)));
    typed();
  };
  const move = (from: number, to: number) => {
    const next = [...parts];
    const [part] = next.splice(from, 1);
    next.splice(to, 0, part);
    setParts(next);
    typed();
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
          <NativeSelect
            id={`${fieldId}-from`}
            value={from ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              router.replace(value ? `/formats/new?from=${value}` : "/formats/new");
            }}
            className="w-full bg-card sm:max-w-md"
          >
            <NativeSelectOption value="">{t("own.blank")}</NativeSelectOption>
            {sources.map((source) => (
              <NativeSelectOption key={source.id} value={source.id}>
                {t("own.copyOf", source.name)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}

      <form
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          setDone(false);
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
                startOver();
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
                  <div className="-ml-3 flex flex-wrap">
                    <Button
                      variant="ghost"
                      className="px-3"
                      disabled={i === 0}
                      aria-label={t("own.moveUpNamed", i + 1)}
                      onClick={() => move(i, i - 1)}
                    >
                      <ArrowUpIcon aria-hidden data-icon="inline-start" />
                      <Say k="own.moveUp" />
                    </Button>
                    <Button
                      variant="ghost"
                      className="px-3"
                      disabled={i === parts.length - 1}
                      aria-label={t("own.moveDownNamed", i + 1)}
                      onClick={() => move(i, i + 1)}
                    >
                      <ArrowDownIcon aria-hidden data-icon="inline-start" />
                      <Say k="own.moveDown" />
                    </Button>
                    <Button
                      variant="ghost"
                      className="px-3"
                      disabled={parts.length === 1}
                      aria-label={t("own.removeNamed", i + 1)}
                      onClick={() => {
                        setParts(parts.filter(({ key }) => key !== part.key));
                        typed();
                      }}
                    >
                      <Say k="own.remove" />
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
              className="inline-flex min-h-12 items-center rounded-lg px-2 font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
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
          <DeleteButton
            action={async () => {
              const result = await deleteOwnFormat({ id });
              if (!result.error) router.push("/formats");
              return result;
            }}
          />
        </section>
      )}
    </div>
  );
}
