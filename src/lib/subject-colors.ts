// A subject's own color, kept in spaces.color. The database checks the same list.
export const SUBJECT_COLORS = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
] as const;
export type SubjectColor = (typeof SUBJECT_COLORS)[number];

// The same colors in every look, light or dark: the `paper-` and `subject-` tokens in
// src/app/globals.css, which globals.test.ts checks. Buttons, links and focus keep the
// look's own accent. The subject's name is always beside the color, so nothing depends
// on seeing it. Written out in full so Tailwind keeps the classes.

// A full card in the subject's color: the subject itself, or something that belongs to
// it, such as its class today. The rest of its look is `.colored-paper` in globals.css.
const PAPER: Record<SubjectColor, string> = {
  red: "bg-paper-red",
  orange: "bg-paper-orange",
  yellow: "bg-paper-yellow",
  green: "bg-paper-green",
  teal: "bg-paper-teal",
  blue: "bg-paper-blue",
  purple: "bg-paper-purple",
  pink: "bg-paper-pink",
};

// Gray paper for a subject with no color. The link inside covers the whole card, so the
// card shows its focus ring, with a gap so it stays clear on every paper. Windows high
// contrast drops the paper's color, so the card gets an edge there.
export const paper = (color: SubjectColor | null) =>
  `colored-paper relative rounded-xl forced-colors:border has-focus-visible:ring-3 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background ${color ? PAPER[color] : "bg-paper-gray"}`;

// A dot, where a color is picked.
export const DOT: Record<SubjectColor, string> = {
  red: "bg-subject-red",
  orange: "bg-subject-orange",
  yellow: "bg-subject-yellow",
  green: "bg-subject-green",
  teal: "bg-subject-teal",
  blue: "bg-subject-blue",
  purple: "bg-subject-purple",
  pink: "bg-subject-pink",
};

// For the icon in a subject's chip on a plain card (src/components/subject-chip.tsx).
export const INK: Record<SubjectColor, string> = {
  red: "text-subject-red",
  orange: "text-subject-orange",
  yellow: "text-subject-yellow",
  green: "text-subject-green",
  teal: "text-subject-teal",
  blue: "text-subject-blue",
  purple: "text-subject-purple",
  pink: "text-subject-pink",
};

// The first color no subject uses yet, then round again, so new subjects differ.
export function nextColor(used: (string | null)[]): SubjectColor {
  const counts = SUBJECT_COLORS.map((color) => used.filter((c) => c === color).length);
  const fewest = Math.min(...counts);
  return SUBJECT_COLORS[counts.indexOf(fewest)];
}
