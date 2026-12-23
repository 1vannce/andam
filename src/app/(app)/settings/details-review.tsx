"use client";

import { useId, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Found, Kind } from "@/lib/details-reader";
import { reviewDetails, tickedDetails, type ReviewRow } from "@/lib/details-review";
import { useDetailName } from "@/lib/use-detail-name";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { saveSpaceDetails } from "../spaces/actions";
import { saveDetails } from "./actions";

// The same as in src/lib/saved-details.ts, as in ./saved-details-form.tsx.
const MAX_DETAIL_LENGTH = 2000;

// Where found details can go: Settings, or one Space with the ones in Settings behind it.
export type DetailsPlace = {
  labels: string[];
  saved: Record<string, string>;
  spaceId?: string;
  fromSettings?: Record<string, string>;
};

// What a file gave, to check before anything is saved. Only the ticked values reach the
// server: never the file, its text or a value left unticked.
export function DetailsReview({
  found,
  kind,
  place,
  onSaved,
  onCancel,
}: {
  found: Found[];
  kind: Kind;
  place: DetailsPlace;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { spaceId } = place;
  // Worked out once, so the rows stay as they are while the save refreshes the page.
  const [{ rows: first, forSubjects }] = useState(() => reviewDetails({ found, kind, ...place }));
  const [rows, setRows] = useState(first);
  const { pending, error, save } = useSave();
  const id = useId();
  const t = useText();
  const nameOf = useDetailName();

  const change = (i: number, next: Partial<ReviewRow>) =>
    setRows(rows.map((row, j) => (j === i ? { ...row, ...next } : row)));
  const count = rows.filter(({ ticked, value }) => ticked && value.trim()).length;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const details = tickedDetails(rows);
        save(
          () => (spaceId ? saveSpaceDetails({ id: spaceId, details }) : saveDetails({ details })),
          { onSaved },
        );
      }}
    >
      <p role="status">
        <Say k={rows.length > 0 ? "read.check" : "read.nothing"} />
      </p>
      {rows.length > 0 && (
        <ul className="grid gap-4 lg:grid-cols-2">
          {rows.map((row, i) => (
            <li
              key={row.label}
              className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-4"
            >
              <label className="flex min-h-12 items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  checked={row.ticked}
                  onChange={(event) => change(i, { ticked: event.target.checked })}
                  aria-describedby={`${id}-${i}-note`}
                  className="size-5 shrink-0 accent-primary"
                />
                {nameOf(row.label)}
              </label>
              <div
                id={`${id}-${i}-note`}
                className="space-y-1 text-sm break-words text-muted-foreground empty:hidden"
              >
                {row.check && (
                  <p className="font-semibold text-foreground">
                    <Say k="read.checkThis" />
                  </p>
                )}
                {row.now !== undefined && (
                  <p className="whitespace-pre-line">
                    <Say
                      k={row.nowInSettings ? "details.fromSettings" : "read.now"}
                      args={[row.now]}
                    />
                  </p>
                )}
                {row.alsoFills.length > 0 && (
                  <p>
                    <Say k="details.alsoFills" args={[row.alsoFills.map(nameOf).join(", ")]} />
                  </p>
                )}
              </div>
              <Textarea
                aria-label={t("read.newValue", nameOf(row.label))}
                value={row.value}
                // Fixing a value means it is wanted.
                onChange={(event) => change(i, { value: event.target.value, ticked: true })}
                maxLength={MAX_DETAIL_LENGTH}
                rows={1}
                autoComplete="off"
                className="mt-auto min-h-12 bg-background"
              />
            </li>
          ))}
        </ul>
      )}
      {forSubjects.length > 0 && (
        <div className="space-y-1">
          <p className="font-semibold">
            <Say k="read.forSubjects" />
          </p>
          <ul className="space-y-1 break-words text-muted-foreground">
            {forSubjects.map(({ label, value }) => (
              <li key={label} className="whitespace-pre-line">
                {nameOf(label)}: {value}
              </li>
            ))}
          </ul>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        {rows.length > 0 && (
          <Button type="submit" disabled={pending || count === 0}>
            {pending ? <Say k="common.saving" /> : <Say k="read.save" args={[count]} />}
          </Button>
        )}
        <Button variant="ghost" onClick={onCancel}>
          <Say k="read.close" />
        </Button>
      </div>
    </form>
  );
}
