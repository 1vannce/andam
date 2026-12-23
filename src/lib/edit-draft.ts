import { read, store } from "./device-store";

// Changes to a saved work or note that are not saved yet, kept on this device. `base` is
// the saved text they started from, so they never silently replace a newer save.
export type EditText = { title: string; text: string };

// The server trims a title, so spaces around it are not a change.
export const sameText = (a: EditText, b: EditText) =>
  a.title.trim() === b.title.trim() && a.text === b.text;

export function keepEdit(key: string, now: EditText, base: EditText) {
  const { title, text } = now;
  store(key, sameText(now, base) ? null : JSON.stringify({ title, text, base }));
}

const isText = (value: unknown): value is EditText =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as EditText).title === "string" &&
  typeof (value as EditText).text === "string";

// The kept changes, if they differ from what is saved now. `stale` ones started from an
// older save, so the user picks whether to put them back.
export function readEdit(key: string, saved: EditText): (EditText & { stale: boolean }) | undefined {
  let kept: unknown;
  try {
    kept = JSON.parse(read(key) ?? "null");
  } catch {
    return undefined;
  }
  const base = (kept as { base?: unknown } | null)?.base;
  if (!isText(kept) || !isText(base) || sameText(kept, saved)) return undefined;
  return { title: kept.title, text: kept.text, stale: !sameText(base, saved) };
}
