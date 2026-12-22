import { PACKS } from "./template-sections";

const SUBJECT_HINTS = PACKS.flatMap(({ subjectHints }) => subjectHints);

// Whole words only, so "lab" is not found in "Collaboration".
const hasWords = (name: string, words: string) =>
  ` ${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ")} `.includes(` ${words} `);

// The user's formats that fit a subject, from the hints in the course packs, in the
// order the packs list them. None when no word in the subject's name is a hint.
export function suggestedFormats<T extends { kind: string }>(
  subjectName: string,
  formats: T[],
): T[] {
  const kinds = new Set(
    SUBJECT_HINTS.filter(({ words }) => words.some((word) => hasWords(subjectName, word))).flatMap(
      (hint) => hint.formats,
    ),
  );
  return [...kinds].flatMap((kind) => formats.filter((format) => format.kind === kind));
}
