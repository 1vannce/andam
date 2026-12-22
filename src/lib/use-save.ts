import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import type { ChangeResult } from "./change-as-user";

// Background saves go one at a time, so the newest pick is saved last. Next.js queues
// server actions too, but leaving a page lets the next one start before the last ends.
let queue: Promise<unknown> = Promise.resolve();

// Runs a server action from a button or form: whether it is busy, and what went wrong.
// `background` is for a change the screen already shows: React holds back page changes
// while a transition runs, so this save runs outside one and the menu keeps working.
export function useSave({ background = false } = {}) {
  const [transitionPending, startTransition] = useTransition();
  const [running, setRunning] = useState(0);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();

  const latest = useRef(0);
  const hidden = useRef(false);

  // Next.js keeps a page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => {
    hidden.current = false;
    return () => {
      hidden.current = true;
      setError(undefined);
      setSaved(false);
    };
  }, []);

  function save(
    action: () => Promise<ChangeResult | void>,
    { onSaved, onFailed }: { onSaved?: () => void; onFailed?: () => void } = {},
  ) {
    setError(undefined);
    if (background) setSaved(false);
    const turn = ++latest.current;
    // In the background a newer pick can be waiting, and only the newest one reports.
    const newest = () => !background || turn === latest.current;
    const run = async () => {
      try {
        const result = await action();
        if (!result?.error) {
          if (background && newest() && !hidden.current) setSaved(true);
          return onSaved?.();
        }
        if (newest()) setError(result.error);
      } catch (error) {
        unstable_rethrow(error);
        if (newest()) {
          setError(
            "That did not work. Check your connection and try again. If it keeps happening, reload the page.",
          );
        }
      }
      onFailed?.();
    };
    if (!background) return startTransition(run);
    setRunning((count) => count + 1);
    const job = queue.then(run);
    queue = job.catch(() => {});
    void job.finally(() => setRunning((count) => count - 1));
  }
  const pending = transitionPending || running > 0;
  return { pending, saved: saved && !pending, error, save };
}
