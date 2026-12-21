"use client";

import { FileArrowUpIcon } from "@phosphor-icons/react/ssr";
import { useState } from "react";
import { Say } from "@/components/say";
import { Button, buttonVariants } from "@/components/ui/button";
import { READABLE } from "@/lib/read-file";
import type { useFileReader } from "@/lib/use-file-reader";
import { useReady } from "@/lib/use-ready";
import { cn } from "@/lib/utils";

// The box to pick a PDF or photos to read on the device, with how it is going. Its label
// and note are the caller's. A button in the app's language, since the browser's own
// file box is in the browser's. Its name is the caller's label, then the button's words.
export function FilePicker({
  id,
  labelId,
  describedBy,
  reader: { reading, problem, stop },
  onPick,
}: {
  id: string;
  labelId: string;
  describedBy: string;
  reader: ReturnType<typeof useFileReader>;
  onPick: (files: FileList | null) => void;
}) {
  const ready = useReady();
  const off = !ready || reading !== undefined;
  const [picked, setPicked] = useState("");
  return (
    <>
      <label
        className={cn(
          buttonVariants({ variant: "outline" }),
          "cursor-pointer bg-card has-focus-visible:ring-3 has-focus-visible:ring-ring max-sm:w-full",
          off && "pointer-events-none opacity-50",
        )}
      >
        <FileArrowUpIcon aria-hidden data-icon="inline-start" />
        <span id={`${id}-pick`}>
          <Say k="read.pick" />
        </span>
        <input
          id={id}
          type="file"
          accept={READABLE}
          multiple
          aria-labelledby={`${labelId} ${id}-pick`}
          aria-describedby={describedBy}
          disabled={off}
          className="sr-only"
          onChange={(event) => {
            // A copy, since clearing the box empties its own list. Cleared so the same
            // file can be picked again, such as after a problem. An older Safari cannot
            // copy: it gets the box's own list, and the box is not cleared.
            const copy = copyOf(event.target.files);
            if (copy) event.target.value = "";
            const files = copy ?? event.target.files;
            setPicked([...(files ?? [])].map(({ name }) => name).join(", "));
            onPick(files);
          }}
        />
      </label>
      {/* Only while it is read: a file that could not be read is named by no line. */}
      <p className="break-words text-sm text-muted-foreground empty:hidden">
        {reading && picked}
      </p>
      <p role="status" className="text-muted-foreground empty:hidden">
        {reading && <Say k={reading === "photos" ? "read.readingPhotos" : "read.reading"} />}
      </p>
      {reading && (
        <Button variant="outline" onClick={stop}>
          <Say k="common.cancel" />
        </Button>
      )}
      <p role="alert" className="text-destructive empty:hidden">
        {problem && <Say k={`read.${problem}`} />}
      </p>
    </>
  );
}

// A new list with the same files, or nothing where the browser has no DataTransfer.
function copyOf(files: FileList | null): FileList | null {
  if (!files || typeof DataTransfer === "undefined") return null;
  try {
    const copy = new DataTransfer();
    for (const file of files) copy.items.add(file);
    return copy.files;
  } catch {
    return null;
  }
}
