// What the app knows about the saved details of the starting formats: the group each
// one is in, a line that explains it and a made-up example. A label from a user's own
// format has none of these. No zod here: the form imports this in the browser.

const DETAIL_GROUPS = ["you", "school", "subject", "formats"] as const;
export type DetailGroup = (typeof DETAIL_GROUPS)[number];

// `id` names the lines `details.help.<id>` and `details.example.<id>` in src/lib/text.
// The order here is the order on the screen.
const KNOWN = [
  { label: "Name", id: "name", group: "you" },
  { label: "Name of Student", id: "studentName", group: "you" },
  { label: "Section", id: "section", group: "you" },
  { label: "Year & Section", id: "yearSection", group: "you" },
  { label: "Program", id: "program", group: "you" },
  { label: "A.Y.", id: "academicYear", group: "you" },
  { label: "Sem", id: "semester", group: "you" },
  { label: "Letterhead", id: "letterhead", group: "school" },
  { label: "Footer", id: "footer", group: "school" },
  { label: "Subject", id: "subject", group: "subject" },
  { label: "Teacher", id: "teacher", group: "subject" },
  { label: "Name of Instructor", id: "instructor", group: "subject" },
  { label: "Course", id: "course", group: "subject" },
  { label: "Group number", id: "groupNumber", group: "subject" },
  { label: "Members", id: "members", group: "subject" },
] as const;

export type DetailId = (typeof KNOWN)[number]["id"];

const keyOf = (label: string) => label.trim().toLowerCase();
const knownAt = (label: string) => KNOWN.findIndex((k) => keyOf(k.label) === keyOf(label));

export const detailId = (label: string): DetailId | undefined => KNOWN[knownAt(label)]?.id;

// The clearer name a form shows for a label, a line in src/lib/text. The label itself stays
// in the saved details and on the printed papers.
const RENAMED = ["academicYear", "semester", "course"] as const;
export const detailNameKey = (label: string) => {
  const id = RENAMED.find((id) => id === detailId(label));
  return id && (`details.name.${id}` as const);
};

// Two labels that ask for the same thing. The first names the box when formats ask for
// both. Each stays a key of its own in the saved details, so every format prints its own.
const PAIRS = [
  ["Name", "Name of Student"],
  ["Teacher", "Name of Instructor"],
  ["Section", "Year & Section"],
];

const differ = (details: Record<string, string>, [a, b]: string[]) => {
  const [one, two] = [details[a]?.trim(), details[b]?.trim()];
  return Boolean(one && two && one !== two);
};

// One place's details (Settings, a subject or a saved work), with a value saved under
// one label of a pair given to the other too. Two different values both stay.
export function joinPairs(details: Record<string, string>): Record<string, string> {
  const joined = { ...details };
  for (const [a, b] of PAIRS) {
    const value = details[a]?.trim() ? details[a] : details[b];
    if (value?.trim() && !differ(details, [a, b])) joined[a] = joined[b] = value;
  }
  return joined;
}

export type DetailBox = {
  label: string;
  // The labels this box fills that a format asks for, its own first.
  fills: string[];
  // The labels it saves.
  writes: string[];
  // The other label of its pair, when that one has a different saved value.
  differsFrom?: string;
};

// The boxes to show for these labels: one for a pair, or two when the pair has two
// different values saved here, so that neither is lost. The other label then shows even
// if no format asks for it.
export function detailBoxes(labels: string[], saved: Record<string, string>): DetailBox[] {
  return labels.flatMap((label): DetailBox[] => {
    const pair = PAIRS.find((pair) => pair.includes(label));
    if (!pair) return [{ label, fills: [label], writes: [label] }];
    const other = pair[0] === label ? pair[1] : pair[0];
    const own = (label: string, differsFrom: string) => ({
      label,
      fills: [label],
      writes: [label],
      differsFrom,
    });
    if (differ(saved, pair)) {
      return labels.includes(other)
        ? [own(label, other)]
        : [own(label, other), own(other, label)];
    }
    if (!labels.includes(other)) return [{ label, fills: [label], writes: pair }];
    return label === pair[0] ? [{ label, fills: pair, writes: pair }] : [];
  });
}

export type GroupOfDetails = { group: DetailGroup; open: boolean; labels: string[] };

// The labels in their groups, without the empty groups. In Settings, what changes per
// subject starts closed. On a subject's page it comes first, and only it starts open.
export function groupDetails(labels: string[], inSubject: boolean): GroupOfDetails[] {
  const order: readonly DetailGroup[] = inSubject
    ? ["subject", "you", "school", "formats"]
    : DETAIL_GROUPS;
  return order
    .map((group) => ({
      group,
      open: inSubject ? group === "subject" : group !== "subject",
      labels: labels
        .filter((label) => (KNOWN[knownAt(label)]?.group ?? "formats") === group)
        .sort((a, b) => knownAt(a) - knownAt(b)),
    }))
    .filter((found) => found.labels.length > 0);
}

// In Settings, what changes per subject is filled on each subject's page, so Settings
// shows one line about it instead of its boxes. A box that already holds a value there,
// or is being typed in, still shows, so nothing saved is hidden.
export function keptInSettings(
  labels: string[],
  saved: Record<string, string>,
  typing: Record<string, string> = {},
): string[] {
  return labels.filter((label) => label in typing || Boolean(saved[label]?.trim()));
}

// The boxes still to save after a save: those changed since `sent` went.
export const unsent = (
  typed: Record<string, string>,
  sent: Record<string, string>,
): Record<string, string> =>
  Object.fromEntries(Object.entries(typed).filter(([label, value]) => sent[label] !== value));
