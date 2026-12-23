import { useMemo, useState } from "react";
import { draftKey, read, store, useStored } from "@/lib/device-store";
import { readDraft, type FormatDraft } from "./format-draft";

// Where a new format is kept on this device, one for each format or page it starts from.
export const newFormatKey = (userId: string, from = "new") => draftKey(userId, "own", from);

// What is typed in a format's form. With a `keptAs` it stays on this device until the format
// is saved, since a phone often reloads the page after a visit to another app.
export function useFormatDraft(keptAs: string | undefined, start: FormatDraft) {
  const stored = useStored(keptAs ?? "");
  const kept = useMemo(() => (keptAs ? readDraft(stored) : undefined), [keptAs, stored]);
  const [typed, setTyped] = useState(start);
  return {
    draft: keptAs ? (kept ?? start) : typed,
    isKept: kept !== undefined,
    change(next: FormatDraft) {
      if (keptAs) store(keptAs, JSON.stringify(next));
      else setTyped(next);
    },
    // Only a kept draft has a way to start over.
    clear() {
      if (keptAs) store(keptAs, null);
    },
    // After a save: what was typed while it was on its way stays.
    clearSaved(saved: FormatDraft) {
      if (!keptAs) setTyped((now) => (now === saved ? start : now));
      else if (read(keptAs) === JSON.stringify(saved)) store(keptAs, null);
    },
  };
}
