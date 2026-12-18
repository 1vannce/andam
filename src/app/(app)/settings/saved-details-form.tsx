"use client";

import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { saveSpaceDetails } from "../spaces/actions";
import { saveDetails } from "./actions";

// The same as in src/lib/saved-details.ts, which the server checks. Not imported, so
// zod stays out of the page.
const MAX_DETAIL_LENGTH = 2000;

// The saved details the user's templates need, for Settings or for one Space. In a
// Space, an empty detail uses the one in Settings, shown as its placeholder.
export function SavedDetailsForm({
  labels,
  saved,
  spaceId,
  fromSettings,
}: {
  labels: string[];
  saved: Record<string, string>;
  spaceId?: string;
  fromSettings?: Record<string, string>;
}) {
  // Only what the user typed here. The rest shows what is saved.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const valueOf = (label: string) => typed[label] ?? saved[label] ?? "";
  const [done, setDone] = useState(false);
  const { pending, error, save } = useSave();
  const id = useId();
  const t = useText();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setDone(false), []);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setDone(false);
        // Only the details changed here, so a page left open elsewhere cannot clear
        // the ones saved since.
        const details = typed;
        save(
          () =>
            spaceId
              ? saveSpaceDetails({ id: spaceId, details })
              : saveDetails({ details }),
          {
            onSaved: () => {
              setTyped({});
              setDone(true);
            },
          },
        );
      }}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        {labels.map((label, i) => (
          <div key={label} className="space-y-2">
            <label htmlFor={`${id}-${i}`} className="block font-semibold">
              {label}
            </label>
            <Textarea
              id={`${id}-${i}`}
              value={valueOf(label)}
              onChange={(event) => {
                setTyped({ ...typed, [label]: event.target.value });
                setDone(false);
              }}
              placeholder={
                fromSettings &&
                (fromSettings[label]
                  ? t("details.fromSettings", fromSettings[label])
                  : t("details.notInSettings"))
              }
              maxLength={MAX_DETAIL_LENGTH}
              rows={1}
              autoComplete="off"
              className="min-h-11 bg-card"
            />
          </div>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          <Say k={pending ? "common.saving" : "details.save"} />
        </Button>
        <p role="status" className="text-muted-foreground empty:hidden">
          {done && <Say k="details.saved" />}
        </p>
      </div>
    </form>
  );
}
