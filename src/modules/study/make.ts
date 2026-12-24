import { READ_KINDS } from "@/lib/work-limits";

// What can be made from saved work, and from which formats. Shared by the server
// action and the buttons.
export const MAKE_KINDS = ["flashcards", "quiz"] as const;
export type MakeKind = (typeof MAKE_KINDS)[number];

// Saved work of these formats gets the buttons, and so do the notes the user wrote.
export const MAKE_FROM: readonly string[] = READ_KINDS;

// Groq's free plan reads about 8,000 tokens a minute, prompt and answer together.
export const MAX_SOURCE = 12_000;

// How much of that some works take. With several, each title goes on a line above its text.
export const sourceLength = (works: { title: string; length: number }[]) =>
  works.length === 1
    ? works[0].length
    : works.reduce((sum, { title, length }) => sum + title.length + length + 12, 0);
