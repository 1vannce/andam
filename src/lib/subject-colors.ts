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

// The same eight colors in every look, light or dark: the `subject-` tokens in
// src/app/globals.css, which globals.test.ts checks. They mark a subject with a dot
// and a stripe only: buttons, links and focus keep the look's own accent. The
// subject's name is always beside the color, so nothing depends on seeing it.
// Written out in full so Tailwind keeps the classes.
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

export const STRIPE: Record<SubjectColor, string> = {
  red: "border-subject-red",
  orange: "border-subject-orange",
  yellow: "border-subject-yellow",
  green: "border-subject-green",
  teal: "border-subject-teal",
  blue: "border-subject-blue",
  purple: "border-subject-purple",
  pink: "border-subject-pink",
};

// The first color no subject uses yet, then round again, so new subjects differ.
export function nextColor(used: (string | null)[]): SubjectColor {
  const counts = SUBJECT_COLORS.map((color) => used.filter((c) => c === color).length);
  const fewest = Math.min(...counts);
  return SUBJECT_COLORS[counts.indexOf(fewest)];
}
