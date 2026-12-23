"use client";

import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { useSave } from "@/lib/use-save";
import { addWorkFormats } from "./actions";

export function AddWorkFormats() {
  const { pending, error, save } = useSave();
  return (
    <>
      <Button variant="outline" disabled={pending} onClick={() => save(() => addWorkFormats())}>
        <Say k={pending ? "common.saving" : "shelf.addFormats"} />
      </Button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
