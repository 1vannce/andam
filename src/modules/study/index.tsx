import { CardsIcon } from "@phosphor-icons/react/ssr";
import { Suspense } from "react";
import type { ModuleManifest, WorkViewProps } from "../types";
import { readCards } from "./cards";
import { Flashcards } from "./flashcards";
import { drawLines } from "./lines";
import { MAKE_FROM, MAX_SOURCE } from "./make";
import { MakeFromWork } from "./make-from-work";
import { MakeToday } from "./make-today";
import { readQuiz } from "./quiz";
import { QuizView } from "./quiz-view";

// Study: reviewers, quizzes, simple notes and flashcards made from her modules.
export const study: ModuleManifest = {
  id: "study",
  name: "module.study",
  about: "module.studyAbout",
  color: "purple",
  Icon: CardsIcon,
  formats: ["simple-notes", "reviewer", "quiz", "flashcards"],
  workViews: {
    flashcards: ({ text }) => {
      const cards = readCards(text);
      if (cards.length === 0) return null;
      const sides = drawLines(cards.flatMap(({ front, back }) => [front, back]));
      return (
        <Flashcards
          cards={cards.map((_, i) => ({ front: sides[2 * i], back: sides[2 * i + 1] }))}
        />
      );
    },
    // A new quiz after the work is edited, so old answers do not stay.
    quiz: ({ text }) => {
      const items = readQuiz(text);
      if (items.length === 0) return null;
      const lines = drawLines(
        items.flatMap(({ question, choices, answer }) => [
          question,
          answer,
          ...choices.map((choice) => choice.text),
        ]),
      );
      let at = 0;
      const drawn = items.map(({ choices }) => ({
        question: lines[at++],
        answer: lines[at++],
        choices: choices.map(() => lines[at++]),
      }));
      return <QuizView key={text} items={items} drawn={drawn} />;
    },
    // Flashcards and a quiz made from notes, the user's own too, or a reviewer, by the AI.
    ...Object.fromEntries(
      MAKE_FROM.map((kind) => [
        kind,
        ({ id, text, aiOn }: WorkViewProps) => {
          if (!aiOn) return null;
          const length = text.trim().length;
          const buttons = <MakeFromWork workIds={[id]} length={length} />;
          // Counted only where it shows.
          if (length > MAX_SOURCE) return buttons;
          return (
            <Suspense fallback={buttons}>
              <MakeToday workIds={[id]} length={length} />
            </Suspense>
          );
        },
      ]),
    ),
  },
};
