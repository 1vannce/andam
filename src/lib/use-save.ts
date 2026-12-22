import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useState, useTransition } from "react";
import type { ChangeResult } from "./change-as-user";

// Runs a server action from a button or form: whether it is busy, and what went wrong.
// `background` is for a change the screen already shows: React holds back page changes
// while a transition runs, so this save runs outside one and the menu keeps working.
export function useSave({ background = false } = {}) {
  const [transitionPending, startTransition] = useTransition();
  const [running, setRunning] = useState(0);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();

  // Next.js keeps a page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setError(undefined);
      setSaved(false);
    },
    [],
  );

  function save(
    action: () => Promise<ChangeResult | void>,
    { onSaved, onFailed }: { onSaved?: () => void; onFailed?: () => void } = {},
  ) {
    setError(undefined);
    if (background) setSaved(false);
    const run = async () => {
      try {
        const result = await action();
        if (!result?.error) {
          if (background) setSaved(true);
          return onSaved?.();
        }
        setError(result.error);
      } catch (error) {
        unstable_rethrow(error);
        setError(
          "That did not work. Check your connection and try again. If it keeps happening, reload the page.",
        );
      }
      onFailed?.();
    };
    if (!background) return startTransition(run);
    setRunning((count) => count + 1);
    void run().finally(() => setRunning((count) => count - 1));
  }
  const pending = transitionPending || running > 0;
  return { pending, saved: saved && !pending, error, save };
}
