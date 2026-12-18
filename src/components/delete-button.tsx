"use client";

import { useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import type { ChangeResult } from "@/lib/change-as-user";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";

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
  const t = useText();
  const key = pending ? "delete.busy" : asking ? "delete.sure" : "delete.start";
  return (
    <>
      <Button
        variant="destructive"
        className={className}
        disabled={pending}
        aria-label={name && t("delete.named", t(key), name)}
        onClick={() => (asking ? save(action) : setAsking(true))}
      >
        <Say k={key} />
      </Button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
