"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { PageTitle } from "@/components/page-title";
import { BLANK_NOTES } from "@/components/paper";
import { Say } from "@/components/say";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { TemplateSection } from "@/lib/template-sections";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { editFormat, resetFormat } from "../actions";
import { MAX_FORMAT_NAME, MAX_PART_INSTRUCTIONS, MAX_RULE, MAX_RULES } from "../limits";

// A format's name, what each part asks the AI to write, and its rules. The parts
// stay as they are: their titles, order and blanks are shown, not edited.
export function EditFormatForm({
  template,
  canReset,
  edited,
  starter,
}: {
  template: { id: string; name: string; sections: TemplateSection[]; rules: string[] };
  canReset: boolean;
  edited: boolean;
  starter: boolean;
}) {
  const [name, setName] = useState(template.name);
  const [instructions, setInstructions] = useState(template.sections.map((s) => s.instructions));
  const [rules, setRules] = useState(template.rules.join("\n"));
  const [done, setDone] = useState<"formats.saved" | "formats.resetDone">();
  const { pending, error, save } = useSave();
  const id = useId();

  // After a save or a reset the page brings what is saved now. The boxes show it.
  const saved = JSON.stringify(template);
  const [shown, setShown] = useState(saved);
  // Typed while a save was on its way, so the boxes hold more than what was saved.
  const [newer, setNewer] = useState(false);
  if (shown !== saved) {
    setShown(saved);
    setNewer(false);
    if (!newer) {
      setName(template.name);
      setInstructions(template.sections.map((s) => s.instructions));
      setRules(template.rules.join("\n"));
    }
  }

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setDone(undefined), []);
  const typed = () => {
    setDone(undefined);
    if (pending) setNewer(true);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <PageTitle>
          <Say k="formats.editTitle" />
        </PageTitle>
        {starter && (
          <p>
            <Say k="module.starter" />
          </p>
        )}
        {edited && (
          <p className="text-muted-foreground">
            <Say k="formats.edited" />
          </p>
        )}
      </div>

      <form
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          setDone(undefined);
          setNewer(false);
          save(
            () =>
              editFormat({
                id: template.id,
                name,
                parts: template.sections.map(({ title }, i) => ({
                  title,
                  instructions: instructions[i],
                })),
                rules: rules.split("\n"),
              }),
            { onSaved: () => setDone("formats.saved") },
          );
        }}
      >
        <div className="space-y-2">
          <label htmlFor={`${id}-name`} className="block font-semibold">
            <Say k="formats.name" />
          </label>
          <Input
            id={`${id}-name`}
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

        <section className="space-y-4" aria-labelledby={`${id}-parts`}>
          <div className="space-y-1">
            <h2 id={`${id}-parts`} className="text-xl font-semibold">
              <Say k="fill.parts" />
            </h2>
            <p className="text-muted-foreground">
              <Say k="formats.partsNote" />
            </p>
          </div>
          <ol className="space-y-4">
            {template.sections.map((section, i) => (
              <li key={i} className="space-y-2 rounded-xl border border-border bg-card p-4">
                <h3 id={`${id}-title-${i}`} className="font-semibold">
                  {i + 1}. {section.title}
                </h3>
                {section.blank && (
                  <p className="text-muted-foreground">
                    <Say k={BLANK_NOTES[section.blank]} />
                  </p>
                )}
                {/* The prompt leaves a saved part out, so there is nothing to change. */}
                {section.blank !== "saved" && (
                  <>
                    <label
                      id={`${id}-told-${i}`}
                      htmlFor={`${id}-part-${i}`}
                      className="block text-sm font-semibold"
                    >
                      <Say k="own.told" />
                    </label>
                    <Textarea
                      id={`${id}-part-${i}`}
                      // Each box has the same label, so its part's heading goes first.
                      aria-labelledby={`${id}-title-${i} ${id}-told-${i}`}
                      value={instructions[i]}
                      onChange={(event) => {
                        const next = [...instructions];
                        next[i] = event.target.value;
                        setInstructions(next);
                        typed();
                      }}
                      maxLength={MAX_PART_INSTRUCTIONS}
                      required
                      rows={3}
                      className="bg-background"
                    />
                  </>
                )}
              </li>
            ))}
          </ol>
        </section>

        <div className="space-y-2">
          <label htmlFor={`${id}-rules`} className="block font-semibold">
            <Say k="own.rules" />
          </label>
          <p id={`${id}-rules-note`} className="text-muted-foreground">
            <Say k="formats.rulesNote" />
          </p>
          <Textarea
            id={`${id}-rules`}
            aria-describedby={`${id}-rules-note`}
            value={rules}
            onChange={(event) => {
              setRules(event.target.value);
              typed();
            }}
            // Each rule is checked on the server. This keeps the box itself sensible.
            maxLength={(MAX_RULE + 1) * MAX_RULES}
            rows={6}
            className="bg-card"
          />
        </div>

        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending}>
            <Say k={pending ? "common.saving" : "formats.save"} />
          </Button>
          <Link
            href={`/fill/${template.id}`}
            className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}
          >
            <Say k="formats.use" />
          </Link>
          <p role="status" className="text-muted-foreground empty:hidden">
            {done && <Say k={done} />}
          </p>
        </div>
      </form>

      {canReset && edited && (
        <ResetButton
          id={template.id}
          // A reset replaces every box.
          onStart={() => setNewer(false)}
          onReset={() => setDone("formats.resetDone")}
        />
      )}
    </div>
  );
}

// Asks once more, since the changes made here are lost.
function ResetButton({
  id,
  onStart,
  onReset,
}: {
  id: string;
  onStart: () => void;
  onReset: () => void;
}) {
  const [asking, setAsking] = useState(false);
  // Leaving the page is a no.
  useLayoutEffect(() => () => setAsking(false), []);
  const { pending, error, save } = useSave();
  const key = pending ? "formats.resetting" : asking ? "formats.resetSure" : "formats.reset";
  return (
    <section className="space-y-2 border-t border-border pt-6">
      <p className="text-muted-foreground">
        <Say k="formats.resetNote" />
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          variant={asking ? "destructive" : "outline"}
          disabled={pending}
          onClick={() => {
            if (!asking) return setAsking(true);
            onStart();
            save(() => resetFormat({ id }), { onSaved: onReset });
          }}
        >
          <Say k={key} />
        </Button>
        {asking && !pending && (
          <Button variant="ghost" onClick={() => setAsking(false)}>
            <Say k="formats.keep" />
          </Button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
