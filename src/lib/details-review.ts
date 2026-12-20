import { detailBoxes, groupDetails, joinPairs } from "./detail-help";
import type { Found, Kind } from "./details-reader";

// What to show after a file is read: each found value beside the one saved now. No zod
// here: the form imports this in the browser.

export type ReviewRow = {
  label: string;
  // The other label of its pair that a format asks for, filled by the same value.
  alsoFills: string[];
  writes: string[];
  // What is saved now, if anything, and whether it comes from Settings.
  now?: string;
  nowInSettings: boolean;
  value: string;
  ticked: boolean;
  check: boolean;
};

const same = (a: string, b: string) => {
  const plain = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();
  return plain(a) === plain(b);
};

// These change each semester, so a study load's newer value starts ticked.
const CHANGES = ["A.Y.", "Sem", "Year & Section"];

// `fromSettings` is given on a subject's page. In Settings, what changes per subject is
// not filled, only listed in `forSubjects`.
export function reviewDetails({
  found,
  kind,
  labels,
  saved,
  fromSettings,
}: {
  found: Found[];
  kind: Kind;
  labels: string[];
  saved: Record<string, string>;
  fromSettings?: Record<string, string>;
}): { rows: ReviewRow[]; forSubjects: Found[] } {
  const own = joinPairs(saved);
  const settings = joinPairs(fromSettings ?? {});
  const boxes = detailBoxes(labels, saved);
  const groups = groupDetails(
    boxes.map(({ label }) => label),
    fromSettings !== undefined,
  );
  const rows: ReviewRow[] = [];
  const forSubjects: Found[] = [];
  for (const { group, labels } of groups) {
    for (const label of labels) {
      const { fills, writes } = boxes.find((box) => box.label === label)!;
      const match = found.find((one) => writes.includes(one.label));
      if (!match) continue;
      const inSettings = [...new Set(fills.flatMap((label) => settings[label] ?? []))];
      const now = own[label] ?? (inSettings.length > 0 ? inSettings.join(" / ") : undefined);
      if (now !== undefined && same(now, match.value)) continue;
      if (!fromSettings && (group === "subject" || group === "formats")) {
        forSubjects.push({ label, value: match.value });
        continue;
      }
      const check = match.check === true;
      rows.push({
        label,
        alsoFills: fills.slice(1),
        writes,
        now,
        nowInSettings: own[label] === undefined,
        value: match.value,
        ticked: !check && (now === undefined || (kind === "load" && CHANGES.includes(match.label))),
        check,
      });
    }
  }
  return { rows, forSubjects };
}

// The details to save: only the ticked rows. An emptied box is left out, so it never
// clears what is saved.
export const tickedDetails = (rows: ReviewRow[]): Record<string, string> =>
  Object.fromEntries(
    rows
      .filter(({ ticked, value }) => ticked && value.trim() !== "")
      .flatMap(({ writes, value }) => writes.map((label) => [label, value])),
  );
