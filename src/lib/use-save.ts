import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import type { ChangeResult } from "./change-as-user";

// Runs a server action from a button or form: whether it is busy, and what went wrong.
export function useSave() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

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
        setError("Not saved. Check your connection and try again.");
      }
      onFailed?.();
    });
  }
  return { pending, error, save };
}
