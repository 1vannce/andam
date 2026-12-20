import type { ModuleManifest } from "../types";
import { Flashcards } from "./flashcards";
import { QuizView } from "./quiz-view";

// Study: reviewers, quizzes, simple notes and flashcards made from her modules.
export const study: ModuleManifest = {
  id: "study",
  name: "module.study",
  about: "module.studyAbout",
  formats: ["simple-notes", "reviewer", "quiz", "flashcards"],
  workViews: {
    flashcards: ({ text }) => <Flashcards text={text} />,
    // A new quiz after the work is edited, so old answers do not stay.
    quiz: ({ text }) => <QuizView key={text} text={text} />,
  },
};
