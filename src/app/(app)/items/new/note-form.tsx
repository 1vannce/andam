"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { NoteEditor } from "@/components/note-editor";
import { Say } from "@/components/say";
import { SpaceSelect, type SpaceChoice } from "@/components/space-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { draftKey, read, store, useStored } from "@/lib/device-store";
import { useReady } from "@/lib/use-ready";
import { useSave } from "@/lib/use-save";
import { NOTE_KIND } from "@/lib/work-limits";
import { saveNote } from "../actions";

// A new note. Until it is saved the text stays on this device, since a phone often
// reloads the page after a visit to another app.
export function NoteForm({
  userId,
  spaces,
  initialSpaceId,
}: {
  userId: string;
  spaces: SpaceChoice[];
  initialSpaceId: string | null;
}) {
  const titleKey = draftKey(userId, NOTE_KIND, "title");
  const textKey = draftKey(userId, NOTE_KIND, "text");
  const title = useStored(titleKey) ?? "";
  const text = useStored(textKey) ?? "";
  const spaceKey = draftKey(userId, NOTE_KIND, "space");
  const stored = useStored(spaceKey);
  // A subject picked on this visit, "" for none.
  const [picked, setPicked] = useState<string>();
  // Else the one kept with the draft. A link from another subject's page wins over one
  // kept with no text. One archived or deleted since is ignored.
  const kept =
    picked ?? (initialSpaceId === null || title || text ? (stored ?? null) : null);
  const spaceId =
    kept === ""
      ? null
      : (spaces.find(({ id }) => id === kept)?.id ?? initialSpaceId);
  const { pending, error, save } = useSave();
  const router = useRouter();
  const id = useId();
  // Nothing is typed, picked or saved before the page can keep it, as in the note's box.
  const ready = useReady();
  // The editor reads its text when it opens. Typed in another tab, it opens again.
  const [otherTab, setOtherTab] = useState(0);
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === textKey || key === null) setOtherTab((count) => count + 1);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [textKey]);

  async function saveNew() {
    const result = await saveNote({ title, text, spaceId });
    if (result.id) {
      router.push(`/items/${result.id}`);
      // Text typed since, in another tab, stays as the next new note.
      if (read(titleKey) === title) store(titleKey, null);
      if (read(textKey) === text) store(textKey, null);
      if (!read(titleKey) && !read(textKey)) {
        store(spaceKey, null);
        setPicked(undefined);
      }
    }
    return result;
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(saveNew);
      }}
    >
      <div className="space-y-2">
        <label htmlFor={`${id}-title`} className="block font-semibold">
          <Say k="work.title" />
        </label>
        <Input
          id={`${id}-title`}
          value={title}
          readOnly={!ready}
          onChange={(event) => store(titleKey, event.target.value || null)}
          required
          maxLength={200}
          autoComplete="off"
          className="bg-card"
        />
      </div>
      <SpaceSelect spaces={spaces} value={spaceId} disabled={!ready} onChange={(value) => {
          setPicked(value ?? "");
          store(spaceKey, value ?? "");
        }} className="sm:w-72" />
      <NoteEditor
        key={otherTab}
        label={<Say k="note.text" />}
        hintId={`${id}-hint`}
        value={text}
        busy={pending}
        onChange={(value) => store(textKey, value || null)}
      />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        <Say k="note.hint" /> <Say k="note.kept" />
      </p>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={pending || !ready}>
        <Say k={pending ? "common.saving" : "common.save"} />
      </Button>
    </form>
  );
}
