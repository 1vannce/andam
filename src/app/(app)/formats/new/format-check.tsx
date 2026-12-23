import { useEffect, useRef } from "react";
import { PageTitle } from "@/components/page-title";
import { BLANK_NOTES, Paper, PaperPart } from "@/components/paper";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { useDetailName } from "@/lib/use-detail-name";
import { useText } from "@/lib/use-text";
import { linesOf, type FormatDraft } from "./format-draft";

// What a "Change" button leads back to: the name, the reminders, or a part by its place.
export type ChangeWhat = "name" | "rules" | number;

// The format as the paper it makes, to check before it is saved.
export function FormatCheck({
  draft: { name, parts, rules },
  onChange,
}: {
  draft: FormatDraft;
  onChange: (what: ChangeWhat) => void;
}) {
  const t = useText();
  const nameOf = useDetailName();
  const reminders = linesOf(rules);
  // It takes the place of the form, so the page starts over at its title.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }, []);

  const change = (what: ChangeWhat, named: string) => (
    <Button
      variant="gray"
      aria-label={t("own.changeNamed", named)}
      onClick={() => onChange(what)}
    >
      <Say k="load.change" />
    </Button>
  );

  return (
    <div className="space-y-6">
      <div ref={top} tabIndex={-1} className="space-y-2 outline-none">
        <PageTitle>
          <Say k="own.checkTitle" />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k="own.checkNote" />
        </p>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 text-xl font-semibold wrap-anywhere">{name}</h2>
          {change("name", t("formats.name"))}
        </div>
        <Paper as="ol" className="space-y-2">
          {parts.map((part, i) => (
            <PaperPart
              key={part.key}
              number={i + 1}
              title={part.title}
              blank={part.blank === "ai" ? undefined : part.blank}
              action={change(i, part.title)}
            >
              {part.blank === "saved" ? (
                <Say k="own.savedNote" args={[part.fields.map(nameOf).join(", ")]} />
              ) : (
                <Say k={part.blank === "ai" ? "own.aiWrites" : BLANK_NOTES[part.blank]} />
              )}
            </PaperPart>
          ))}
        </Paper>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 text-xl font-semibold">
            <Say k="own.reminders" args={[reminders.length]} />
          </h2>
          {change("rules", t("formats.rules"))}
        </div>
        {reminders.length > 0 && (
          <ul className="list-disc space-y-1 pl-6 wrap-anywhere">
            {reminders.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
