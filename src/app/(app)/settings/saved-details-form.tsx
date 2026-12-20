"use client";

import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { detailId, groupDetails } from "@/lib/detail-help";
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
  usedIn,
  saved,
  spaceId,
  fromSettings,
}: {
  labels: string[];
  // The names of the formats that use each label.
  usedIn: Record<string, string[]>;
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

  const placeholderOf = (label: string) => {
    if (fromSettings?.[label]) return t("details.fromSettings", fromSettings[label]);
    const known = detailId(label);
    if (known) return t("details.example", t(`details.example.${known}`));
    return fromSettings && t("details.notInSettings");
  };

  const field = (label: string) => {
    const known = detailId(label);
    const formats = usedIn[label]?.join(", ");
    // The label's place in the list, which is the same in every group.
    const fieldId = `${id}-${labels.indexOf(label)}`;
    return (
      <div key={label} className="flex flex-col gap-2">
        <label htmlFor={fieldId} className="block font-semibold">
          {label}
        </label>
        <div id={`${fieldId}-help`} className="space-y-1 text-sm text-muted-foreground">
          {known && (
            <p>
              <Say k={`details.help.${known}`} />
            </p>
          )}
          {formats && (
            <p className="text-xs">
              <Say k="details.usedIn" args={[formats]} />
            </p>
          )}
        </div>
        <Textarea
          id={fieldId}
          aria-describedby={`${fieldId}-help`}
          value={valueOf(label)}
          onChange={(event) => {
            setTyped({ ...typed, [label]: event.target.value });
            setDone(false);
          }}
          placeholder={placeholderOf(label)}
          maxLength={MAX_DETAIL_LENGTH}
          rows={1}
          autoComplete="off"
          className="mt-auto min-h-12 bg-card"
        />
      </div>
    );
  };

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
      {/* A closed group keeps its fields in the form, so they still save. */}
      {groupDetails(labels, spaceId !== undefined).map(({ group, open, labels }) => (
        <details key={group} open={open}>
          <summary className="min-h-12 cursor-pointer rounded-lg py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <h3 className="inline font-semibold">
              <Say k={`details.group.${group}`} />
            </h3>
            {!open && (
              <span className="block text-sm text-muted-foreground">
                <Say k={spaceId ? "details.settingsNote" : "details.subjectNote"} />
              </span>
            )}
          </summary>
          <div className="grid gap-4 pt-2 lg:grid-cols-2">{labels.map(field)}</div>
        </details>
      ))}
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
