"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DeleteButton } from "@/components/delete-button";
import { Download } from "@/components/download";
import { ErrorText } from "@/components/error-text";
import { NoteEditor } from "@/components/note-editor";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { SpaceSelect, type SpaceChoice } from "@/components/space-select";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PhotoPart } from "@/lib/photos";
import type { Formulas } from "@/lib/formulas";
import type { SavedParts } from "@/lib/saved-details";
import { useKeyboard } from "@/lib/use-keyboard";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import type { WorkPhoto } from "@/lib/work";
import { deleteWork, editWork, type WorkFields } from "../actions";
import { WorkPhotos } from "./work-photos";

type Props = {
  // `templateKind` is set when the text has the AI's own lab worksheet header to lay out.
  work: WorkFields & { id: string; templateKind?: string };
  spaces: SpaceChoice[];
  // A note the user wrote, which is edited in the note editor.
  isNote: boolean;
};

type PhotoProps = {
  // Every part of its template, and which hold the user's own photos.
  parts: PhotoPart[];
  photos: WorkPhoto[];
  // Placed photos whose file was deleted since.
  missing: string[];
  spacePhotos: { id: string; title: string }[];
};

type SavedProps = {
  // What the app draws from the user's saved details, such as a header.
  saved: SavedParts;
  // Saved details the parts need that have no value yet. Null: the work has no saved parts.
  missingDetails: string[] | null;
  // The formulas in the text, drawn on the server, for the files.
  formulas: Formulas;
};

// One saved work: read, download, edit or delete it. `children` is its text, laid out.
export function Work({
  work,
  spaces,
  isNote,
  parts,
  photos,
  missing,
  spacePhotos,
  saved,
  missingDetails,
  formulas,
  view,
  practice = false,
  children,
}: Props &
  PhotoProps &
  SavedProps & {
    // A module's way to use this work, such as flashcards to flip.
    view?: ReactNode;
    // It is for practice, so its view comes first, and the files are the second step.
    practice?: boolean;
    children: ReactNode;
  }) {
  const [editing, setEditing] = useState(false);
  // The photos as they are on the page now, captions being typed included.
  const [current, setCurrent] = useState(photos);
  // Its keyboard makes this page shorter (`viewport` in ./page.tsx), for captions too.
  useKeyboard();
  const editButton = useRef<HTMLButtonElement>(null);
  if (editing) {
    return (
      <WorkForm
        work={work}
        spaces={spaces}
        isNote={isNote}
        onClose={() => {
          setEditing(false);
          // After the button shows again.
          requestAnimationFrame(() => editButton.current?.focus());
        }}
      />
    );
  }

  const space = spaces.find(({ id }) => id === work.spaceId);
  const download = (
    <div data-tour="item-download">
      <Download
        title={work.title}
        quiet={practice}
        pieces={[
          {
            text: work.text,
            templateKind: work.templateKind,
            parts,
            photos: current.filter(({ fileId }) => !missing.includes(fileId)),
            saved,
          },
        ]}
        formulas={formulas}
      />
    </div>
  );
  return (
    <article className="space-y-6">
      <div className="space-y-2 break-words">
        <PageTitle>{work.title}</PageTitle>
        <div className="flex flex-wrap items-center gap-2">
          {space && (
            <Link
              href={`/spaces/${space.id}`}
              className={cn(buttonVariants({ variant: "gray" }), WRAPPING, "min-h-12")}
            >
              <span className="min-w-0">{space.name}</span>
            </Link>
          )}
          <Button ref={editButton} variant="outline" onClick={() => setEditing(true)}>
            <Say k="tasks.edit" />
          </Button>
        </div>
      </div>
      {!practice && download}
      {missingDetails && (
        <p className="text-muted-foreground">
          {missingDetails.length === 0 ? (
            <Say k="work.detailsKept" />
          ) : (
            <>
              <Say k="work.notSaved" args={[missingDetails.join(", ")]} />{" "}
              <Link href="/settings/details" className="underline underline-offset-4">
                <Say k="work.addInSettings" />
              </Link>
              {space && (
                <>
                  <Say k="work.orIn" />
                  <Link href={`/spaces/${space.id}`} className="underline underline-offset-4">
                    {space.name}
                  </Link>
                </>
              )}
              .
            </>
          )}
        </p>
      )}
      {view}
      {practice && download}
      {/* The saved work on its paper (src/components/document-view.tsx). */}
      {children}
      {parts.some((part) => part.photos) && (
        <WorkPhotos
          workId={work.id}
          spaceId={work.spaceId}
          parts={parts.filter((part) => part.photos).map(({ title }) => title)}
          photos={photos}
          missing={missing}
          spacePhotos={spacePhotos}
          onChange={setCurrent}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <DeleteButton action={() => deleteWork({ id: work.id })} />
      </div>
    </article>
  );
}

function WorkForm({ work, spaces, isNote, onClose }: Props & { onClose: () => void }) {
  const [title, setTitle] = useState(work.title);
  const [text, setText] = useState(work.text);
  const [spaceId, setSpaceId] = useState(work.spaceId);
  const { pending, error, save } = useSave();
  const form = useRef<HTMLFormElement>(null);
  const id = useId();

  // The Edit button is below the text, so start again from the top. The braces matter:
  // some browsers return a promise here, which React would take for a cleanup.
  useEffect(() => {
    form.current?.scrollIntoView();
  }, []);

  return (
    <form
      ref={form}
      className="scroll-mt-8 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(() => editWork({ id: work.id, title, text, spaceId }), { onSaved: onClose });
      }}
    >
      <PageTitle>
        <Say k={isNote ? "note.editTitle" : "work.editTitle"} />
      </PageTitle>
      <div className="space-y-2">
        <label htmlFor={`${id}-title`} className="block font-semibold">
          <Say k="work.title" />
        </label>
        <Input
          id={`${id}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={200}
          autoFocus
          autoComplete="off"
          className="bg-card"
        />
      </div>
      <SpaceSelect
        spaces={spaces}
        value={spaceId}
        keep={work.spaceId}
        onChange={setSpaceId}
        className="sm:w-72"
      />
      {isNote ? (
        <>
          <NoteEditor
            label={<Say k="note.text" />}
            hintId={`${id}-marks`}
            value={text}
            busy={pending}
            onChange={setText}
          />
          <p id={`${id}-marks`} className="text-sm text-muted-foreground">
            <Say k="note.hint" />
          </p>
        </>
      ) : (
        <div className="space-y-2">
          <label htmlFor={`${id}-text`} className="block font-semibold">
            <Say k="work.text" />
          </label>
          <Textarea
            id={`${id}-text`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            required
            aria-describedby={`${id}-marks`}
            // On a phone, not a part of the screen's height, which changes with the keyboard.
            className="field-sizing-fixed h-100 lg:h-[60dvh] bg-card leading-relaxed"
          />
          <p id={`${id}-marks`} className="text-sm text-muted-foreground">
            <Say k="work.marks" />
          </p>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          <Say k={pending ? "common.saving" : "common.save"} />
        </Button>
        <Button variant="ghost" onClick={onClose}>
          <Say k="common.cancel" />
        </Button>
      </div>
    </form>
  );
}
