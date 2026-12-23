"use client";

import Link from "next/link";
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  detailBoxes,
  detailId,
  groupDetails,
  joinPairs,
  keptInSettings,
  unsent,
  type DetailBox,
} from "@/lib/detail-help";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { useText } from "@/lib/use-text";
import { saveSpaceDetails } from "../spaces/actions";
import { saveDetails } from "./actions";
import { FillFromFile } from "./fill-from-file";

// The same as in src/lib/saved-details.ts, which the server checks. Not imported, so
// zod stays out of the page.
const MAX_DETAIL_LENGTH = 2000;

// The saved details the user's templates need, for Settings or for one Space. In a
// Space, an empty detail uses the one in Settings, shown as its placeholder. Two labels
// that ask for the same thing share one box, which saves both.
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
  const boxes = detailBoxes(labels, saved);
  const joined = joinPairs(saved);
  const settings = fromSettings && joinPairs(fromSettings);
  const [done, setDone] = useState(false);
  const { pending, error, save } = useSave();
  const id = useId();
  const t = useText();
  // The boxes as they are now, for when a save ends: more may be typed by then.
  const latest = useRef(typed);
  useLayoutEffect(() => {
    latest.current = typed;
  });

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setDone(false), []);

  const placeholderOf = ({ label, fills }: DetailBox) => {
    // Settings can hold two different values for one box here.
    const values = [...new Set(fills.flatMap((label) => settings?.[label] ?? []))];
    if (values.length > 0) return t("details.fromSettings", values.join(" / "));
    const known = detailId(label);
    if (known) return t("details.example", t(`details.example.${known}`));
    return settings && t("details.notInSettings");
  };

  const field = (box: DetailBox) => {
    const { label, fills, writes, differsFrom } = box;
    const known = detailId(label);
    const formats = [...new Set(fills.flatMap((label) => usedIn[label] ?? []))].join(", ");
    // The box's place in the list, which is the same in every group.
    const fieldId = `${id}-${boxes.indexOf(box)}`;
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
          {fills.length > 1 && (
            <p>
              <Say k="details.alsoFills" args={[fills.slice(1).join(", ")]} />
            </p>
          )}
          {differsFrom && (
            <p className="font-semibold text-foreground">
              <Say k="details.differs" args={[differsFrom]} />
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
          value={typed[label] ?? joined[label] ?? ""}
          onChange={(event) => {
            const { value } = event.target;
            setTyped({ ...typed, ...Object.fromEntries(writes.map((label) => [label, value])) });
            setDone(false);
          }}
          placeholder={placeholderOf(box)}
          maxLength={MAX_DETAIL_LENGTH}
          rows={1}
          autoComplete="off"
          className="mt-auto min-h-12 bg-card"
        />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <FillFromFile place={{ labels, saved, spaceId, fromSettings }} />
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
                // Only what was sent leaves the boxes.
                const rest = unsent(latest.current, details);
                setTyped(rest);
                setDone(Object.keys(rest).length === 0);
              },
            },
          );
        }}
      >
        {/* A closed group keeps its fields in the form, so they still save. */}
        {groupDetails(
          boxes.map(({ label }) => label),
          spaceId !== undefined,
        ).map(({ group, open, labels }) =>
          group === "subject" && spaceId === undefined ? (
            <SubjectLine key={group}>
              {keptInSettings(labels, joined, typed).map((label) =>
                field(boxes.find((box) => box.label === label)!),
              )}
            </SubjectLine>
          ) : (
            <details key={group} open={open}>
              <summary className="min-h-12 cursor-pointer rounded-lg py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring">
                <h3 className="inline font-semibold">
                  <Say k={`details.group.${group}`} />
                </h3>
                {!open && (
                  <span className="block text-sm text-muted-foreground">
                    <Say k="details.settingsNote" />
                  </span>
                )}
              </summary>
              <div className="grid gap-4 pt-2 lg:grid-cols-2">
                {labels.map((label) => field(boxes.find((box) => box.label === label)!))}
              </div>
            </details>
          ),
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap items-center gap-4">
          {/* The main button in Settings. On a subject's page that is Add task. */}
          <Button type="submit" variant={spaceId ? "outline" : "default"} disabled={pending}>
            <Say k={pending ? "common.saving" : "details.save"} />
          </Button>
          <p role="status" className="text-muted-foreground empty:hidden">
            {done && <Say k="details.saved" />}
          </p>
        </div>
      </form>
    </div>
  );
}

// In Settings, the details that change per subject are filled on each subject's page.
// `children` are the boxes that already hold a value here, kept so nothing is hidden.
function SubjectLine({ children }: { children: ReactNode[] }) {
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">
        <Say k="details.group.subject" />
      </h3>
      <p>
        <Say k="details.subjectLine" />
      </p>
      <Link href="/spaces" className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}>
        <Say k="details.toSubjects" />
      </Link>
      {children.length > 0 && <div className="grid gap-4 pt-2 lg:grid-cols-2">{children}</div>}
    </div>
  );
}
