"use client";

import { CameraIcon } from "@phosphor-icons/react/ssr";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { FILE_TYPES, extensionOf } from "@/lib/files";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { MAX_CAPTION_LENGTH, PHOTO_EXTENSIONS, type WorkPhoto } from "@/lib/work-limits";
import { uploadFile } from "../../files/upload-file";
import { setWorkPhotos } from "../actions";

const ACCEPT = [
  ...PHOTO_EXTENSIONS.map((extension) => `.${extension}`),
  ...new Set(PHOTO_EXTENSIONS.map((extension) => FILE_TYPES[extension])),
].join();

type Props = {
  workId: string;
  spaceId: string | null;
  // Parts of the template that hold the user's own photos.
  parts: string[];
  photos: WorkPhoto[];
  // Placed photos whose file was deleted since.
  missing: string[];
  // Photos already in the work's Space.
  spacePhotos: { id: string; title: string }[];
  // Every change, saved or not yet, so a download has the newest captions.
  onChange: (photos: WorkPhoto[]) => void;
  // While photos are being sent. Leaving this part then would drop them from the work.
  onSending: (sending: boolean) => void;
};

// The user's own photos in the parts the AI left for them. They go in as they are,
// with the user's own captions. Every change is saved at once.
export function WorkPhotos({
  workId,
  spaceId,
  parts,
  photos,
  missing,
  spacePhotos,
  onChange,
  onSending,
}: Props) {
  const [list, setList] = useState(photos);
  // The newest list, also between renders, such as while photos upload.
  const latest = useRef(photos);
  const saved = useRef(JSON.stringify(photos));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState<{ part: string; name: string; percent: number }>();
  const queue = useRef<Promise<void>>(Promise.resolve());
  const id = useId();
  const t = useText();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setError(undefined), []);

  function update(next: WorkPhoto[]) {
    latest.current = next;
    setList(next);
    onChange(next);
  }

  // Saves the whole list, one save after the other, so the last change wins.
  function save(next: WorkPhoto[]) {
    update(next);
    saved.current = JSON.stringify(next);
    setError(undefined);
    queue.current = queue.current.then(async () => {
      setSaving(true);
      try {
        const result = await setWorkPhotos({ id: workId, photos: next });
        if (result.error) setError(result.error);
      } catch {
        setError("Not saved. Check your connection and try again.");
      }
      setSaving(false);
    });
  }

  async function upload(part: string, files: File[]) {
    if (!spaceId) return;
    onSending(true);
    try {
      await send(spaceId, part, files);
    } catch {
      setError("Not added. Check your connection and try again.");
    }
    setSending(undefined);
    onSending(false);
  }

  async function send(spaceId: string, part: string, files: File[]) {
    for (const file of files) {
      // A picker can still offer other files. Only these can go in the Word and PDF.
      if (!PHOTO_EXTENSIONS.some((extension) => extension === extensionOf(file.name))) {
        setError(`${file.name}: use a JPG, PNG or WebP photo.`);
        break;
      }
      setSending({ part, name: file.name, percent: 0 });
      const result = await uploadFile(file, spaceId, (percent) =>
        setSending({ part, name: file.name, percent }),
      );
      if (result.error) {
        setError(`${file.name}: ${result.error}`);
        break;
      }
      // The file was saved, but its ID was lost on the way. It is in the Space's files.
      if (!result.id) {
        setError(t("work.addedToSpace", file.name));
        break;
      }
      save([...latest.current, { part, fileId: result.id, caption: "" }]);
    }
  }

  if (!spaceId) {
    return (
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">
          <Say k="photos.title" />
        </h2>
        <p className="text-muted-foreground">
          <Say k="photos.needSpace" />
        </p>
      </section>
    );
  }

  const titles = new Map(spacePhotos.map((photo) => [photo.id, photo.title]));
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-6">
      <div className="space-y-1">
        <h2 id={`${id}-title`} className="text-xl font-semibold">
          <Say k="photos.title" />
        </h2>
        <p className="text-muted-foreground">
          <Say k="photos.intro" />
        </p>
      </div>

      {parts.map((part) => {
        const inPart = list
          .map((photo, index) => ({ photo, index }))
          .filter(({ photo }) => photo.part === part);
        const choices = spacePhotos.filter(
          (photo) => !inPart.some(({ photo: placed }) => placed.fileId === photo.id),
        );
        return (
          <div key={part} className="space-y-3">
            <h3 className="text-base font-semibold">{part}</h3>
            {inPart.length > 0 && (
              <ul className="space-y-3">
                {inPart.map(({ photo, index }, n) => {
                  const name = titles.get(photo.fileId) ?? t("photos.number", n + 1);
                  const gone = missing.includes(photo.fileId);
                  return (
                    <li
                      key={`${photo.fileId}-${index}`}
                      className="flex flex-wrap items-start gap-3 rounded-xl bg-muted p-3"
                    >
                      {gone ? (
                        <p className="min-w-0 flex-1 basis-48 text-destructive">
                          <Say k="photos.gone" />
                        </p>
                      ) : (
                        <>
                          {/* An uploaded file opens through a short private link. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/files/${photo.fileId}`}
                            alt=""
                            loading="lazy"
                            className="size-20 shrink-0 rounded-lg bg-card object-cover"
                          />
                          <div className="min-w-0 flex-1 basis-48 space-y-1">
                            <label
                              htmlFor={`${id}-caption-${index}`}
                              className="block text-sm font-semibold break-words"
                            >
                              <Say k="photos.captionFor" args={[name]} />
                            </label>
                            <Input
                              id={`${id}-caption-${index}`}
                              value={photo.caption}
                              maxLength={MAX_CAPTION_LENGTH}
                              placeholder={t("photos.captionExample")}
                              autoComplete="off"
                              className="bg-card"
                              onChange={(event) =>
                                update(
                                  latest.current.map((item, i) =>
                                    i === index ? { ...item, caption: event.target.value } : item,
                                  ),
                                )
                              }
                              onBlur={() => {
                                if (JSON.stringify(latest.current) !== saved.current) {
                                  save(latest.current);
                                }
                              }}
                            />
                          </div>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        aria-label={t("photos.takeOutNamed", name, part)}
                        onClick={() => save(latest.current.filter((_, i) => i !== index))}
                      >
                        <Say k="photos.takeOut" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex flex-wrap items-end gap-2">
              <label
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring max-sm:w-full",
                  sending && "pointer-events-none opacity-50",
                )}
              >
                <CameraIcon aria-hidden data-icon="inline-start" />
                <Say k="photos.add" />
                <input
                  type="file"
                  aria-label={t("photos.addTo", part)}
                  multiple
                  accept={ACCEPT}
                  disabled={Boolean(sending)}
                  className="sr-only"
                  onChange={(event) => {
                    upload(part, [...(event.target.files ?? [])]);
                    // So picking the same file again counts as a change.
                    event.target.value = "";
                  }}
                />
              </label>
              {choices.length > 0 && (
                <div className="space-y-2 max-sm:w-full">
                  <label htmlFor={`${id}-pick-${part}`} className="block text-sm font-semibold">
                    <Say k="photos.pickOne" />
                  </label>
                  <NativeSelect
                    id={`${id}-pick-${part}`}
                    className="w-full bg-card sm:w-64"
                    value=""
                    onChange={(event) => {
                      if (event.target.value) {
                        save([
                          ...latest.current,
                          { part, fileId: event.target.value, caption: "" },
                        ]);
                      }
                    }}
                  >
                    <NativeSelectOption value="">{t("photos.choose")}</NativeSelectOption>
                    {choices.map(({ id, title }) => (
                      <NativeSelectOption key={id} value={id}>
                        {title}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              )}
            </div>
            {sending?.part === part && (
              <p role="status" className="text-muted-foreground break-words">
                <Say k="photos.sending" args={[sending.name, sending.percent]} />
              </p>
            )}
          </div>
        );
      })}

      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {saving && <Say k="common.saving" />}
      </p>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
