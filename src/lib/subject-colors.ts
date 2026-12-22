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
const fill = (color: SubjectColor | null) => (color ? PAPER[color] : "bg-paper-gray");

// Gray paper for a subject with no color. The link inside covers the whole card, so the
// card shows its focus ring, with a gap so it stays clear on every paper. Windows high
// contrast drops the paper's color, so the card gets an edge there.
export const paper = (color: SubjectColor | null) =>
  `colored-paper relative rounded-xl forced-colors:border has-focus-visible:ring-3 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background ${fill(color)}`;

// The same paper on a part of a plain card. A press goes to the card's link, so only the
// card shows it. In Windows high contrast each part gets an edge.
const PART = "colored-paper pointer-events-none flex shrink-0 items-center";

// Behind an icon, such as a format's, in the color of its group.
export const paperIcon = (color: SubjectColor | null) =>
  `${PART} size-12 justify-center rounded-lg forced-colors:border ${fill(color)}`;

// The folded corner on the top below: a darker shade of it (`.colored-corner` in globals.css).
export const TOP_CORNER = "dog-ear colored-corner";

// The top of a saved work's card, in the color of its subject.
export const paperTop = (color: SubjectColor | null) =>
  `${PART} justify-between gap-2 px-4 py-3 forced-colors:border-b ${fill(color)}`;

// The folded corner of a plain card, in the color of its group.
const CORNER: Record<SubjectColor, string> = {
  red: "[--flap:var(--color-paper-red)]",
  orange: "[--flap:var(--color-paper-orange)]",
  yellow: "[--flap:var(--color-paper-yellow)]",
  green: "[--flap:var(--color-paper-green)]",
  teal: "[--flap:var(--color-paper-teal)]",
  blue: "[--flap:var(--color-paper-blue)]",
  purple: "[--flap:var(--color-paper-purple)]",
  pink: "[--flap:var(--color-paper-pink)]",
};
export const paperCorner = (color: SubjectColor | null) =>
  `${TOP_CORNER} ${color ? CORNER[color] : "[--flap:var(--color-paper-gray)]"}`;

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
