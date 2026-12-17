"use client";

import { UploadIcon } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { EXTENSIONS, FILE_TYPES } from "@/lib/files";
import { cn } from "@/lib/utils";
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
  const nextId = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const inputId = useId();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  // Files that are still being sent stay.
  useLayoutEffect(
    () => () => {
      setAdded(0);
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
      const { error, canRetry } = await uploadFile(file, spaceId, (percent) =>
        change(id, { percent }),
      );
      if (error) return change(id, { percent: undefined, error, canRetry });
      remove(id);
      setAdded((count) => count + 1);
    });
  }

  function add(files: File[]) {
    const fresh = files.map((file) => ({ id: nextId.current++, file }));
    setAdded(0);
    setUploads((list) => [...list, ...fresh]);
    fresh.forEach(send);
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <label
          className={cn(
            buttonVariants({ variant: "outline" }),
            "cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring",
          )}
        >
          <UploadIcon aria-hidden data-icon="inline-start" />
          Add files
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
        <p id={inputId} className="text-sm text-muted-foreground">
          Photos, PDF, Word or PowerPoint, up to 25 MB each.
        </p>
      </div>

      {uploads.length > 0 && (
        <ul className="space-y-2">
          {uploads.map((upload) => (
            <li key={upload.id} className="space-y-2 rounded-xl bg-muted p-4">
              <p className="font-medium break-words">{upload.file.name}</p>
              {upload.error ? (
                <>
                  <p role="alert" className="text-destructive">
                    {upload.error}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {upload.canRetry && (
                      <Button
                        variant="outline"
                        aria-label={`Try again: ${upload.file.name}`}
                        onClick={() => {
                          change(upload.id, { error: undefined });
                          send(upload);
                        }}
                      >
                        Try again
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      className={upload.canRetry ? undefined : "-ml-4"}
                      aria-label={`Close the message about ${upload.file.name}`}
                      onClick={() => remove(upload.id)}
                    >
                      Close
                    </Button>
                  </div>
                </>
              ) : upload.percent === undefined ? (
                <p className="text-muted-foreground">Waiting</p>
              ) : (
                <div className="flex items-center gap-3">
                  <progress
                    aria-label={`Sending ${upload.file.name}`}
                    max={100}
                    value={upload.percent}
                    className="h-2 min-w-0 flex-1 accent-primary"
                  />
                  <span className="w-20 text-right text-muted-foreground tabular-nums">
                    {upload.percent < 100 ? `${upload.percent}%` : "Saving..."}
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="font-medium empty:hidden">
        {added > 0 && (added === 1 ? "1 file added." : `${added} files added.`)}
      </p>
    </div>
  );
}
