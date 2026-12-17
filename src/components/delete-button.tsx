"use client";

import { useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import type { ChangeResult } from "@/lib/change-as-user";
import { useSave } from "@/lib/use-save";

// Asks once more, since what is deleted cannot come back.
export function DeleteButton({
  action,
  name,
  className,
}: {
  action: () => Promise<ChangeResult>;
  // What it deletes, for a screen reader, when the page has several of these.
  name?: string;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  // Leaving the page is a no.
  useLayoutEffect(() => () => setAsking(false), []);
  const { pending, error, save } = useSave();
  const label = pending ? "Deleting..." : asking ? "Yes, delete it" : "Delete";
  return (
    <>
      <Button
        variant="destructive"
        className={className}
        disabled={pending}
        aria-label={name && `${label}: ${name}`}
        onClick={() => (asking ? save(action) : setAsking(true))}
      >
        {label}
      </Button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
