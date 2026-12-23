"use client";

import { unstable_rethrow } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { DeleteButton } from "@/components/delete-button";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { SpaceSelect, type SpaceChoice } from "@/components/space-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { addSet, deleteSet, editSet, type SetFields } from "./actions";

// The name, subject and exam day of a study set, for a new one or to change one.
export function SetForm({
  set,
  spaces,
  setId,
}: {
  set: SetFields;
  spaces: SpaceChoice[];
  // None for a new one.
  setId?: string;
}) {
  const [title, setTitle] = useState(set.title);
  const [examDate, setExamDate] = useState(set.examDate ?? "");
  const [spaceId, setSpaceId] = useState(set.spaceId);
  const { pending, error, save } = useSave();
  // Next.js keeps the page of a new set in memory after leaving it. The next one starts empty.
  const isMade = useRef(false);
  useLayoutEffect(
    () => () => {
      if (!isMade.current) return;
      isMade.current = false;
      setTitle("");
      setExamDate("");
      setSpaceId(null);
    },
    [],
  );
  const id = useId();
  const t = useText();
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = { title, spaceId, examDate: examDate || null };
        save(async () => {
          if (setId) return editSet({ setId, ...fields });
          isMade.current = true;
          try {
            const result = await addSet(fields);
            if (result?.error) isMade.current = false;
            return result;
          } catch (error) {
            // A set that was made leaves this page by throwing too.
            unstable_rethrow(error);
            isMade.current = false;
            throw error;
          }
        });
      }}
    >
      <div className="space-y-2">
        <label htmlFor={`${id}-title`} className="block font-semibold">
          <Say k="sets.name" />
        </label>
        <Input
          id={`${id}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={t("sets.nameExample")}
          required
          maxLength={200}
          autoComplete="off"
          className="bg-card sm:w-96"
        />
      </div>
      <SpaceSelect
        spaces={spaces}
        value={spaceId}
        keep={set.spaceId}
        onChange={setSpaceId}
        className="sm:w-72"
      />
      <div className="space-y-2">
        <label htmlFor={`${id}-exam`} className="block font-semibold">
          <Say k="sets.exam" />
        </label>
        <Input
          id={`${id}-exam`}
          type="date"
          value={examDate}
          onChange={(event) => setExamDate(event.target.value)}
          className="bg-card sm:w-72"
        />
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" variant={setId ? "outline" : "default"} disabled={pending}>
        <Say k={pending ? "common.saving" : setId ? "common.save" : "sets.make"} />
      </Button>
    </form>
  );
}

export const DeleteSet = ({ setId }: { setId: string }) => (
  <DeleteButton action={() => deleteSet({ setId })} />
);
