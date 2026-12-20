"use client";

import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { READABLE } from "@/lib/read-file";
import type { useFileReader } from "@/lib/use-file-reader";
import { useReady } from "@/lib/use-ready";

// The box to pick a PDF or photos to read on the device, with how it is going. Its label
// and note are the caller's.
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
  return (
    <>
      <Input
        id={id}
        type="file"
        accept={READABLE}
        multiple
        aria-describedby={describedBy}
        disabled={!ready || reading !== undefined}
        onChange={(event) => onPick(event.target.files)}
        className="h-auto bg-card py-3"
      />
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
