import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PlainKey } from "@/lib/text";
import { MAX_PART_INSTRUCTIONS, MAX_PART_TITLE } from "../limits";
import type { FilledBy, Part, Problem } from "./format-draft";

// What each choice is called, what it is like, and an example for the big box.
const CHOICES: Record<FilledBy, { name: PlainKey; note: PlainKey; what: PlainKey; example: PlainKey }> = {
  ai: {
    name: "own.byAi",
    note: "own.byAiNote",
    what: "own.whatAi",
    example: "own.exampleAi",
  },
  result: {
    name: "own.byResult",
    note: "own.byResultNote",
    what: "own.whatMine",
    example: "own.exampleResult",
  },
  file: {
    name: "own.byFile",
    note: "own.byFileNote",
    what: "own.whatMine",
    example: "own.exampleFile",
  },
};
const FILLED_BY = Object.keys(CHOICES) as FilledBy[];

// The boxes of one part: its heading, who fills it and what goes in. Each keeps an example
// in view, since one inside the box goes away on typing.
export function PartFields({
  id,
  part,
  problem,
  onChange,
}: {
  id: string;
  part: Extract<Part, { blank: FilledBy }>;
  problem?: Problem;
  onChange: (next: Partial<Pick<typeof part, "title" | "instructions" | "blank">>) => void;
}) {
  const { what, example } = CHOICES[part.blank];
  return (
    <>
      <div className="space-y-1">
        <label htmlFor={`${id}-title`} className="block text-sm font-semibold">
          <Say k="own.partTitle" />
        </label>
        <p id={`${id}-title-note`} className="text-sm text-muted-foreground">
          <Say k="own.titleExample" />
        </p>
        <Input
          id={`${id}-title`}
          aria-describedby={`${id}-title-note ${id}-title-error`}
          aria-invalid={problem?.box === "title"}
          value={part.title}
          onChange={(event) => onChange({ title: event.target.value })}
          maxLength={MAX_PART_TITLE}
          required
          autoComplete="off"
          className="bg-background"
        />
        <div id={`${id}-title-error`}>
          <ErrorText>{problem?.box === "title" && <Say k={problem.message} />}</ErrorText>
        </div>
      </div>
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-sm font-semibold">
          <Say k="own.filledBy" />
        </legend>
        {FILLED_BY.map((by) => (
          <label
            key={by}
            className="group/by flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-4 py-2 outline-offset-2 outline-ring has-checked:border-input has-checked:bg-accent has-checked:text-accent-foreground has-focus-visible:outline-3"
          >
            <input
              type="radio"
              name={`${id}-by`}
              value={by}
              checked={part.blank === by}
              onChange={() => onChange({ blank: by })}
              aria-describedby={`${id}-${by}-note`}
              className="size-4 shrink-0 accent-accent-foreground outline-none"
            />
            <span className="min-w-0">
              <Say k={CHOICES[by].name} />
              <span
                id={`${id}-${by}-note`}
                aria-hidden
                className="block text-sm text-muted-foreground group-has-checked/by:text-accent-foreground"
              >
                <Say k={CHOICES[by].note} />
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="space-y-1">
        <label htmlFor={`${id}-what`} className="block text-sm font-semibold">
          <Say k={what} />
        </label>
        <p id={`${id}-what-note`} className="text-sm text-muted-foreground">
          <Say k={example} />
        </p>
        <Textarea
          id={`${id}-what`}
          aria-describedby={`${id}-what-note ${id}-what-error`}
          aria-invalid={problem?.box === "what"}
          value={part.instructions}
          onChange={(event) => onChange({ instructions: event.target.value })}
          maxLength={MAX_PART_INSTRUCTIONS}
          required
          rows={3}
          className="bg-background"
        />
        <div id={`${id}-what-error`}>
          <ErrorText>{problem?.box === "what" && <Say k={problem.message} />}</ErrorText>
        </div>
      </div>
    </>
  );
}
