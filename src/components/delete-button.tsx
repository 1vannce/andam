"use client";

import { TrashIcon } from "@phosphor-icons/react/ssr";
import { useLayoutEffect, useRef, useState } from "react";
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
  quiet = false,
}: {
  action: () => Promise<ChangeResult>;
  // What it deletes, for a screen reader, when the page has several of these.
  name?: string;
  className?: string;
  // Only a trash can until it is tapped, for a row in a list. Needs a `name`.
  quiet?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  // Leaving the page is a no.
  useLayoutEffect(() => () => setAsking(false), []);
  const { pending, error, save } = useSave();
  const t = useText();
  const start = useRef<HTMLButtonElement>(null);
  const key = pending ? "delete.busy" : asking ? "delete.sure" : "delete.start";
  const icon = quiet && !asking && !pending;
  return (
    <>
      <Button
        ref={start}
        variant={icon ? "ghost" : "destructive"}
        className={icon ? "size-12 p-0 text-muted-foreground" : className}
        disabled={pending}
        aria-label={name && t("delete.named", t(key), name)}
        onClick={() => (asking ? save(action, { onFailed: () => setAsking(false) }) : setAsking(true))}
      >
        {icon ? <TrashIcon aria-hidden /> : <Say k={key} />}
      </Button>
      {asking && !pending && (
        <Button
          variant="ghost"
          aria-label={name && t("delete.named", t("delete.keep"), name)}
          onClick={() => {
            setAsking(false);
            // This button goes away, so a keyboard goes back to the one that asked.
            start.current?.focus();
          }}
        >
          <Say k="delete.keep" />
        </Button>
      )}
      <ErrorText>{error}</ErrorText>
    </>
  );
}
