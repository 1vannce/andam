"use client";

import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { type ChangeEvent, type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useDetailName } from "@/lib/use-detail-name";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { useText } from "@/lib/use-text";
import { saveSpaceDetails } from "../spaces/actions";
import { saveDetails } from "./actions";
import { FillFromFile } from "./fill-from-file";

// The same as in src/lib/saved-details.ts, which the server checks. Not imported, so
// zod stays out of the page.
const MAX_DETAIL_LENGTH = 2000;

// These can take more than one line. So can a label of the user's own.
const LONG = ["letterhead", "footer", "members", undefined];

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
  const nameOf = useDetailName();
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
    const value = typed[label] ?? joined[label] ?? "";
    // A one-line field would drop the line breaks of a value saved before.
    const Field = LONG.includes(known) || (joined[label] ?? "").includes("\n") ? Textarea : Input;
    return (
      <div key={label} className="flex flex-col gap-2">
        <label htmlFor={fieldId} className="block font-semibold">
          {nameOf(label)}
        </label>
        {/* One line, the most useful one, so the form stays short. */}
        <p
          id={`${fieldId}-help`}
          className={cn(
            "text-sm text-muted-foreground empty:hidden",
            differsFrom && "font-semibold text-foreground",
          )}
        >
          {differsFrom ? (
            <Say k="details.differs" args={[nameOf(differsFrom)]} />
          ) : fills.length > 1 ? (
            <Say k="details.alsoFills" args={[fills.slice(1).map(nameOf).join(", ")]} />
          ) : known ? (
            <Say k={`details.help.${known}`} />
          ) : (
            formats && <Say k="details.usedIn" args={[formats]} />
          )}
        </p>
        <Field
          id={fieldId}
          aria-describedby={`${fieldId}-help`}
          value={value}
          onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const { value } = event.target;
            setTyped({ ...typed, ...Object.fromEntries(writes.map((label) => [label, value])) });
            setDone(false);
          }}
          placeholder={placeholderOf(box)}
          maxLength={MAX_DETAIL_LENGTH}
          autoComplete="off"
          className="mt-auto min-h-13 bg-card"
        />
      </div>
    );
  };

  return (
    <div className="@container space-y-4">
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
            <details key={group} open={open} className="group/details">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <h3 className="font-semibold">
                  <Say k={`details.group.${group}`} />
                </h3>
                <CaretDownIcon aria-hidden className="size-5 shrink-0 group-open/details:rotate-180" />
              </summary>
              <div className="grid gap-4 pt-2 @2xl:grid-cols-2">
                {labels.map((label) => field(boxes.find((box) => box.label === label)!))}
              </div>
            </details>
          ),
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap items-center gap-4">
          {/* The main button in Settings. On a subject's page that is "Use a format". */}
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
      <Link href="/spaces" className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}>
        <Say k="details.toSubjects" />
      </Link>
      {children.length > 0 && <div className="grid gap-4 pt-2 @2xl:grid-cols-2">{children}</div>}
    </div>
  );
}
