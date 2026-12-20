"use client";

import { useId, useState } from "react";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { answerLabel, isRight, readQuiz, type QuizItem } from "./quiz";

// A saved quiz to answer on the page, then check. Nothing is saved, and the saved
// text below never changes.
export function QuizView({ text }: { text: string }) {
  const items = readQuiz(text);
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
            <fieldset className="space-y-2 rounded-xl border border-border bg-card p-4">
              <legend className="sr-only">
                <Say k="quiz.item" args={[i + 1]} />
              </legend>
              <p className="font-semibold">
                {i + 1}. {item.question}
              </p>
              <Answer
                item={item}
                name={`${id}-${i}`}
                value={given[i] ?? ""}
                disabled={checked}
                onChange={(value) => answer(i, value)}
              />
              {checked && <Result item={item} right={isRight(item, given[i] ?? "")} />}
            </fieldset>
          </li>
        ))}
      </ol>
      <div role="status" className="font-semibold empty:hidden">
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
  name,
  value,
  disabled,
  onChange,
}: {
  item: QuizItem;
  name: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  if (item.kind === "typed") {
    return (
      <Input
        aria-label={item.question}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
      />
    );
  }
  const options =
    item.kind === "choice"
      ? item.choices.map(({ label, text }) => ({
          value: label,
          text: `${label}) ${text}`,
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

function Result({ item, right }: { item: QuizItem; right: boolean }) {
  if (right) {
    return (
      <p className="font-semibold">
        <Say k="quiz.right" />
      </p>
    );
  }
  const label = item.kind === "choice" ? answerLabel(item) : undefined;
  const choice = item.choices.find((c) => c.label === label);
  return (
    <p>
      <Say k="quiz.wrong" args={[choice ? `${choice.label}) ${choice.text}` : item.answer]} />
    </p>
  );
}
