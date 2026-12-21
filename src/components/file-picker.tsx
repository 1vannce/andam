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
// file box is in the browser's. As there, the button's words are not part of its name:
// the caller's label is its one name.
export function FilePicker({
  id,
  describedBy,
  reader: { reading, problem, stop },
  onPick,
}: {
  id: string;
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
        <span aria-hidden>
          <Say k="read.pick" />
        </span>
        <input
          id={id}
          type="file"
          accept={READABLE}
          multiple
          aria-describedby={describedBy}
          disabled={off}
          className="sr-only"
          onChange={(event) => {
            const { files } = event.target;
            setPicked([...(files ?? [])].map(({ name }) => name).join(", "));
            onPick(files);
            // The reader has copied the files, so the same file can be picked again,
            // such as after a problem.
            event.target.value = "";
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
