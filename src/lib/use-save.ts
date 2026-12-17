import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useState, useTransition } from "react";
import type { ChangeResult } from "./change-as-user";

// Runs a server action from a button or form: whether it is busy, and what went wrong.
export function useSave() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  // Next.js keeps a page in memory after leaving it. Old errors must not wait there.
  useLayoutEffect(() => () => setError(undefined), []);

  function save(
    action: () => Promise<ChangeResult | void>,
    { onSaved, onFailed }: { onSaved?: () => void; onFailed?: () => void } = {},
  ) {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result?.error) return onSaved?.();
        setError(result.error);
      } catch (error) {
        unstable_rethrow(error);
        setError(
          "That did not work. Check your connection and try again. If it keeps happening, reload the page.",
        );
      }
      onFailed?.();
    });
  }
  return { pending, error, save };
}
