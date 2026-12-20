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

// The same eight colors in every theme, light or dark. They mark a subject with a
// dot and a stripe only: buttons, links and focus keep the theme's own accent. The
// subject's name is always beside the color, so nothing depends on seeing it.
// Written out in full so Tailwind keeps the classes.
export const DOT: Record<SubjectColor, string> = {
  red: "bg-red-500",
  orange: "bg-orange-500",
  yellow: "bg-amber-400",
  green: "bg-emerald-500",
  teal: "bg-teal-500",
  blue: "bg-sky-500",
  purple: "bg-violet-500",
  pink: "bg-pink-400",
};

export const STRIPE: Record<SubjectColor, string> = {
  red: "border-red-500",
  orange: "border-orange-500",
  yellow: "border-amber-400",
  green: "border-emerald-500",
  teal: "border-teal-500",
  blue: "border-sky-500",
  purple: "border-violet-500",
  pink: "border-pink-400",
};

export const isSubjectColor = (value: unknown): value is SubjectColor =>
  typeof value === "string" && (SUBJECT_COLORS as readonly string[]).includes(value);

// The first color no subject uses yet, then round again, so new subjects differ.
export function nextColor(used: (string | null)[]): SubjectColor {
  const counts = SUBJECT_COLORS.map((color) => used.filter((c) => c === color).length);
  const fewest = Math.min(...counts);
  return SUBJECT_COLORS[counts.indexOf(fewest)];
}
