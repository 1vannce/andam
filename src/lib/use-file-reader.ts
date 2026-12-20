import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ReaderNotLoaded, readFiles, type FileProblem } from "./read-file";
import type { Piece } from "./page-lines";

// Reads the files a person picks, one pick at a time. Leaving the page stops it, since
// Next.js keeps the page in memory, hidden.
export function useFileReader() {
  const [reading, setReading] = useState<"file" | "photos">();
  const [problem, setProblem] = useState<FileProblem>();
  const current = useRef<AbortController>(undefined);

  const stop = useCallback(() => {
    current.current?.abort();
    current.current = undefined;
    setReading(undefined);
    setProblem(undefined);
  }, []);
  useLayoutEffect(() => stop, [stop]);

  // `onRead` gets the pages, unless the page was left or something else was picked. If it
  // waits for anything, it must check `signal` before it shows them.
  async function read(
    picked: FileList | null,
    onRead: (pages: Piece[][], signal: AbortSignal) => void | Promise<void>,
  ) {
    const files = [...(picked ?? [])];
    if (files.length === 0) return;
    stop();
    const mine = new AbortController();
    current.current = mine;
    setReading("file");
    const { signal } = mine;
    const result = await readFiles(files, {
      signal,
      onPhotos: () => !signal.aborted && setReading("photos"),
    });
    if (signal.aborted) return;
    try {
      if (result.pages) await onRead(result.pages, signal);
      else setProblem(result.problem);
    } catch (error) {
      if (signal.aborted) return;
      setProblem(error instanceof ReaderNotLoaded ? "notLoaded" : "unreadable");
    }
    if (!signal.aborted) setReading(undefined);
  }
  return { reading, problem, read, stop };
}
