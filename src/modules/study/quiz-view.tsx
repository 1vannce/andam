"use client";

import { useId, useState, type ReactNode } from "react";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { answerLabel, isRight, type QuizItem } from "./quiz";

// An item's question, choices and answer, drawn on the server by ./lines.tsx so their
// formulas show. The answers are still checked against the text in `items`.
export type DrawnItem = { question: ReactNode; choices: ReactNode[]; answer: ReactNode };

// A saved quiz to answer on the page, then check. Nothing is saved, and the saved
// text below never changes.
export function QuizView({ items, drawn }: { items: QuizItem[]; drawn: DrawnItem[] }) {
  const [given, setGiven] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const id = useId();
  if (items.length === 0) return null;

  const score = items.filter((item, i) => isRight(item, given[i] ?? "")).length;
  const answer = (i: number, value: string) => {
    const next = [...given];
    next[i] = value;
    setGiven(next);
  };

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4">
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        <Say k="quiz.take" />
      </h2>
      <ol className="space-y-4">
        {items.map((item, i) => (
          <li key={i}>
            <fieldset className="min-w-0 space-y-2 rounded-xl border border-border bg-card p-4">
              <legend id={`${id}-${i}-question`} className="font-semibold">
                {item.number}. {drawn[i].question}
              </legend>
              <Answer
                item={item}
                choices={drawn[i].choices}
                labelledBy={`${id}-${i}-question`}
                name={`${id}-${i}`}
                value={given[i] ?? ""}
                disabled={checked}
                onChange={(value) => answer(i, value)}
              />
              {checked && (
                <Result item={item} drawn={drawn[i]} given={given[i] ?? ""} />
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      <div role="status" className="min-h-6 font-semibold">
        {checked && <Say k="quiz.score" args={[score, items.length]} />}
      </div>
      {checked ? (
        <Button
          variant="outline"
          onClick={() => {
            setGiven([]);
            setChecked(false);
          }}
        >
          <Say k="quiz.again" />
        </Button>
      ) : (
        <Button onClick={() => setChecked(true)}>
          <Say k="quiz.check" />
        </Button>
      )}
    </section>
  );
}

function Answer({
  item,
  choices,
  labelledBy,
  name,
  value,
  disabled,
  onChange,
}: {
  item: QuizItem;
  choices: ReactNode[];
  // The question, which names a typed answer's field.
  labelledBy: string;
  name: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  if (item.kind === "typed") {
    return (
      <Input
        aria-labelledby={labelledBy}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
      />
    );
  }
  const options: { value: string; text: ReactNode }[] =
    item.kind === "choice"
      ? item.choices.map(({ label }, i) => ({
          value: label,
          text: (
            <>
              {label}) {choices[i]}
            </>
          ),
        }))
      : [
          { value: "true", text: "True" },
          { value: "false", text: "False" },
        ];
  return (
    <div className="space-y-1">
      {options.map((option) => (
        <label key={option.value} className="flex min-h-12 items-center gap-3">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            disabled={disabled}
            onChange={() => onChange(option.value)}
            className="size-5 shrink-0 accent-primary"
          />
          <span>{option.text}</span>
        </label>
      ))}
    </div>
  );
}

function Result({ item, drawn, given }: { item: QuizItem; drawn: DrawnItem; given: string }) {
  // What was typed shows beside the answer key, also when it is right, so the user can
  // see for themselves when the two only look the same to the app.
  const typed = item.kind === "typed" && given.trim() && (
    <p className="wrap-anywhere">
      <Say k="quiz.typed" /> {given}
    </p>
  );
  if (isRight(item, given)) {
    return (
      <>
        <p className="font-semibold">
          <Say k="quiz.right" />
        </p>
        {typed}
        {typed && (
          <p>
            <Say k="quiz.key" /> {drawn.answer}
          </p>
        )}
      </>
    );
  }
  const label = item.kind === "choice" ? answerLabel(item) : undefined;
  const at = item.choices.findIndex((c) => c.label === label);
  return (
    <>
      {typed}
      <p>
        <Say k="quiz.wrong" />{" "}
        {at >= 0 ? (
          <>
            {label}) {drawn.choices[at]}
          </>
        ) : (
          drawn.answer
        )}
      </p>
    </>
  );
}
