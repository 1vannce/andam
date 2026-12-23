"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import {
  Activity,
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
import { draftKey, read, store } from "@/lib/device-store";
import { keepEdit, readEdit, sameText } from "@/lib/edit-draft";
import type { PhotoPart } from "@/lib/photos";
import type { Formulas } from "@/lib/formulas";
import type { SavedParts } from "@/lib/saved-details";
import { useDetailName } from "@/lib/use-detail-name";
import { useKeyboard } from "@/lib/use-keyboard";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import type { WorkPhoto } from "@/lib/work-limits";
import { deleteWork, editWork, type WorkFields } from "../actions";
import { WorkPhotos } from "./work-photos";

type Props = {
  // `templateKind` is set when the text has the AI's own lab worksheet header to lay out.
  work: WorkFields & { id: string; templateKind?: string };
  spaces: SpaceChoice[];
  // A note the user wrote, which is edited in the note editor.
  isNote: boolean;
  // Whose changes are kept on this device until they are saved.
  userId: string;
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
  userId,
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
  const [sending, setSending] = useState(false);
  // Its keyboard makes this page shorter (`viewport` in ./page.tsx), for captions too.
  useKeyboard();
  const editButton = useRef<HTMLButtonElement>(null);
  const nameOf = useDetailName();
  const form = editing && (
    <WorkForm
      work={work}
      spaces={spaces}
      isNote={isNote}
      userId={userId}
      onClose={() => {
        setEditing(false);
        // After the button shows again.
        requestAnimationFrame(() => editButton.current?.focus());
      }}
    />
  );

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
  // While editing, the work is hidden and not taken away, as a page that was left. So cards
  // or a quiz being made from it are not lost: the link to them waits here.
  return (
    <>
      {form}
      <Activity mode={editing ? "hidden" : "visible"}>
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
              <Button ref={editButton} variant="outline" disabled={sending} onClick={() => setEditing(true)}>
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
                  <Say k="work.notSaved" args={[missingDetails.map(nameOf).join(", ")]} />{" "}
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
          {/* Practice starts again when its cards or questions changed. */}
          <Fragment key={practice ? work.text : undefined}>{view}</Fragment>
          {practice && download}
          {/* The saved work on its paper (src/components/document-view.tsx). */}
          {children}
          {parts.some((part) => part.photos) && (
            <WorkPhotos
              key={work.spaceId}
              workId={work.id}
              spaceId={work.spaceId}
              parts={parts.filter((part) => part.photos).map(({ title }) => title)}
              photos={photos}
              missing={missing}
              spacePhotos={spacePhotos}
              onChange={setCurrent}
              onSending={setSending}
            />
          )}
          <div className="flex flex-wrap gap-2">
            <DeleteButton
              action={async () => {
                const key = draftKey(userId, work.id, "edit");
                const kept = read(key);
                store(key, null);
                try {
                  const result = await deleteWork({ id: work.id });
                  // Not deleted, so its unsaved changes stay too.
                  if (result.error) store(key, kept);
                  return result;
                } catch (error) {
                  // Deleted: the action leads to Saved work, which arrives here as an error.
                  unstable_rethrow(error);
                  store(key, kept);
                  throw error;
                }
              }}
            />
          </div>
        </article>
      </Activity>
    </>
  );
}

function WorkForm({ work, spaces, isNote, userId, onClose }: Props & { onClose: () => void }) {
  const key = draftKey(userId, work.id, "edit");
  // Changes left from before, such as after the phone reloaded the page.
  const [left] = useState(() => readEdit(key, work));
  const [base, setBase] = useState({ title: work.title, text: work.text });
  const [{ title, text }, setValues] = useState(left && !left.stale ? left : base);
  // Changes made before a newer save: put back only if the user says so. Until then the
  // boxes wait, since typing in them would write over what is kept.
  const [older, setOlder] = useState(left?.stale ? left : undefined);
  // The note editor reads its text when it opens, so putting old text back opens it again.
  const [putBack, setPutBack] = useState(0);
  const [spaceId, setSpaceId] = useState(work.spaceId);
  const [asking, setAsking] = useState(false);
  // Leaving the page is a no.
  useLayoutEffect(() => () => setAsking(false), []);
  const changed = spaceId !== work.spaceId || !sameText({ title, text }, base);
  // The boxes as they are now, for when a save ends: more may be typed by then.
  const latest = useRef({ title, text, spaceId });
  useLayoutEffect(() => {
    latest.current = { title, text, spaceId };
  });
  const { pending, error, save } = useSave();
  const form = useRef<HTMLFormElement>(null);
  const id = useId();

  // The Edit button is below the text, so start again from the top. The braces matter:
  // some browsers return a promise here, which React would take for a cleanup.
  useEffect(() => {
    form.current?.scrollIntoView();
  }, []);

  function edit(next: { title: string; text: string }) {
    setValues(next);
    setAsking(false);
    keepEdit(key, next, base);
  }

  function send() {
    const sent = { title, text, spaceId };
    save(() => editWork({ id: work.id, ...sent }), {
      onSaved: () => {
        const now = latest.current;
        if (sameText(now, sent) && now.spaceId === sent.spaceId) {
          store(key, null);
          onClose();
        } else {
          // Typed during the save: the form stays open with it.
          const next = { title: sent.title.trim(), text: sent.text };
          setBase(next);
          keepEdit(key, now, next);
        }
      },
    });
  }

  function cancel() {
    // Nothing was picked yet, so the older changes stay for next time.
    if (older) return onClose();
    if (changed && !asking) return setAsking(true);
    store(key, null);
    onClose();
  }

  return (
    <form
      ref={form}
      className="scroll-mt-8 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <PageTitle>
        <Say k={isNote ? "note.editTitle" : "work.editTitle"} />
      </PageTitle>
      {older && (
        <div className="space-y-2 rounded-xl bg-muted p-4">
          <p role="status">
            <Say k="work.olderChanges" />
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                edit({ title: older.title, text: older.text });
                setOlder(undefined);
                setPutBack((count) => count + 1);
              }}
            >
              <Say k="work.putBack" />
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                store(key, null);
                setOlder(undefined);
              }}
            >
              <Say k="work.dropOlder" />
            </Button>
          </div>
        </div>
      )}
      <div className="space-y-2">
        <label htmlFor={`${id}-title`} className="block font-semibold">
          <Say k="work.title" />
        </label>
        <Input
          id={`${id}-title`}
          value={title}
          onChange={(event) => edit({ title: event.target.value, text })}
          required
          disabled={older !== undefined}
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
            key={putBack}
            label={<Say k="note.text" />}
            hintId={`${id}-marks`}
            value={text}
            busy={pending || older !== undefined}
            onChange={(value) => edit({ title, text: value })}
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
            onChange={(event) => edit({ title, text: event.target.value })}
            required
            disabled={older !== undefined}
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
        <Button type="submit" disabled={pending || older !== undefined}>
          <Say k={pending ? "common.saving" : "common.save"} />
        </Button>
        <Button variant="ghost" disabled={pending} onClick={cancel}>
          <Say k={asking ? "work.discard" : "common.cancel"} />
        </Button>
        {asking && (
          <Button variant="ghost" onClick={() => setAsking(false)}>
            <Say k="work.keepEditing" />
          </Button>
        )}
      </div>
    </form>
  );
}
