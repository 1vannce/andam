// What the app knows about the saved details of the starting formats: the group each
// one is in, a line that explains it and a made-up example. A label from a user's own
// format has none of these. No zod here: the form imports this in the browser.

export const DETAIL_GROUPS = ["you", "school", "subject", "formats"] as const;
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
