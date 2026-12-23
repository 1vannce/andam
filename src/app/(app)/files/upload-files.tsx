"use client";

import { UploadSimpleIcon } from "@phosphor-icons/react/ssr";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Say, SayMessage } from "@/components/say";
import { Button, buttonVariants } from "@/components/ui/button";
import type { UploadSpace } from "@/db/upload-limits";
import { EXTENSIONS, FILE_TYPES, inMegabytes, isAlmostFull } from "@/lib/files";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { DRIVE_READY } from "@/lib/drive-ready";
import { DriveButton } from "./drive-button";
import { uploadFile } from "./upload-file";

type Upload = {
  id: number;
  file: File;
  // Undefined while it waits for its turn.
  percent?: number;
  error?: string;
  canRetry?: boolean;
};

const ACCEPT = [
  ...EXTENSIONS.map((extension) => `.${extension}`),
  ...new Set(Object.values(FILE_TYPES)),
].join();

// Adds files to a Space, one after the other. Finished ones leave this list and show
// in the Space's own list of files.
export function UploadFiles({ spaceId }: { spaceId: string }) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [added, setAdded] = useState(0);
  const [space, setSpace] = useState<UploadSpace>();
  const nextId = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const inputId = useId();
  const t = useText();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  // Files that are still being sent stay.
  useLayoutEffect(
    () => () => {
      setAdded(0);
      setSpace(undefined);
      setUploads((list) => list.filter((upload) => !upload.error));
    },
    [],
  );

  const change = (id: number, changes: Partial<Upload>) =>
    setUploads((list) =>
      list.map((upload) => (upload.id === id ? { ...upload, ...changes } : upload)),
    );
  const remove = (id: number) =>
    setUploads((list) => list.filter((upload) => upload.id !== id));

  function send({ id, file }: Upload) {
    queue.current = queue.current.then(async () => {
      change(id, { percent: 0 });
      const { error, canRetry, space } = await uploadFile(file, spaceId, (percent) =>
        change(id, { percent }),
      );
      if (error) return change(id, { percent: undefined, error, canRetry });
      remove(id);
      setSpace(space);
      setAdded((count) => count + 1);
    })
    // A rejected queue would leave every later file waiting.
    .catch(() =>
      change(id, {
        percent: undefined,
        error: "Not added. Check your connection and try again.",
        canRetry: true,
      }),
    );
  }

  function add(files: File[]) {
    const fresh = files.map((file) => ({ id: nextId.current++, file }));
    setAdded(0);
    setUploads((list) => [...list, ...fresh]);
    fresh.forEach(send);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <label
          className={cn(
            buttonVariants({ variant: "outline" }),
            "cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring",
          )}
        >
          <UploadSimpleIcon aria-hidden data-icon="inline-start" />
          <Say k="files.add" />
          <input
            type="file"
            multiple
            accept={ACCEPT}
            aria-describedby={inputId}
            className="sr-only"
            onChange={(event) => {
              add([...(event.target.files ?? [])]);
              // So picking the same file again counts as a change.
              event.target.value = "";
            }}
          />
        </label>
        {DRIVE_READY && <DriveButton spaceId={spaceId} />}
        <div className="basis-full space-y-1 text-sm text-muted-foreground">
          <p id={inputId}>
            <Say k="files.types" />
          </p>
          {DRIVE_READY && (
            <p>
              <Say k="drive.note" />
            </p>
          )}
        </div>
      </div>

      {uploads.length > 0 && (
        <ul className="space-y-2">
          {uploads.map((upload) => (
            <li key={upload.id} className="space-y-2 rounded-xl bg-muted p-4">
              <p className="font-semibold break-words">{upload.file.name}</p>
              {upload.error ? (
                <>
                  <p role="alert" className="text-destructive">
                    <SayMessage message={upload.error} />
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {upload.canRetry && (
                      <Button
                        variant="outline"
                        aria-label={t("files.retryNamed", upload.file.name)}
                        onClick={() => {
                          change(upload.id, { error: undefined });
                          send(upload);
                        }}
                      >
                        <Say k="error.retry" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      className={upload.canRetry ? undefined : "-ml-4"}
                      aria-label={t("files.closeNamed", upload.file.name)}
                      onClick={() => remove(upload.id)}
                    >
                      <Say k="files.close" />
                    </Button>
                  </div>
                </>
              ) : upload.percent === undefined ? (
                <p className="text-muted-foreground">
                  <Say k="files.waiting" />
                </p>
              ) : (
                <div className="flex items-center gap-3">
                  <progress
                    aria-label={t("files.sendingNamed", upload.file.name)}
                    max={100}
                    value={upload.percent}
                    className="h-2 min-w-0 flex-1 accent-accent-foreground"
                  />
                  <span className="w-20 text-right text-muted-foreground tabular-nums">
                    {upload.percent < 100 ? `${upload.percent}%` : <Say k="common.saving" />}
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="font-semibold empty:hidden">
        {added > 0 && <Say k="files.added" args={[added]} />}
      </p>
      <p role="status" className="text-muted-foreground empty:hidden">
        {space && isAlmostFull(space) && (
          <Say k="files.almostFull" args={[inMegabytes(space.used), inMegabytes(space.limit)]} />
        )}
      </p>
    </div>
  );
}
