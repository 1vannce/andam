import { NOTE_KIND } from "@/lib/work-limits";

// What can be made from saved work, and from which formats. Shared by the server
// action and the buttons.
export const MAKE_KINDS = ["flashcards", "quiz"] as const;
export type MakeKind = (typeof MAKE_KINDS)[number];

// Saved work of these formats gets the buttons, and so do the notes the user wrote.
export const MAKE_FROM = ["simple-notes", "reviewer", NOTE_KIND];

// Groq's free plan reads about 8,000 tokens a minute, prompt and answer together.
export const MAX_SOURCE = 12_000;
