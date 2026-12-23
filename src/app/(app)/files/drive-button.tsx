"use client";

import { GoogleDriveLogoIcon, XIcon } from "@phosphor-icons/react/ssr";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { addDriveFiles } from "./actions";

const PROBLEMS = {
  closed: "drive.closed",
  blocked: "drive.tapAgain",
  failed: "drive.failed",
  gone: "drive.failed",
} as const;

// Adds links to files in the user's own Google Drive. The files stay there. Goes in the
// wrapping row of ./upload-files.tsx, which has the note about it.
export function DriveButton({ spaceId }: { spaceId: string }) {
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(0);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS>();
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState(false);
  const picking = useRef<AbortController>(undefined);

  const clear = () => {
    setAdded(0);
    setProblem(undefined);
    setError(undefined);
  };
  // Next.js keeps this page in memory after leaving it. Old messages must not wait there, and
  // Google's window must not stay over the next page.
  useLayoutEffect(
    () => () => {
      clear();
      picking.current?.abort();
    },
    [],
  );

  async function add() {
    clear();
    setBusy(true);
    const { signal } = (picking.current = new AbortController());
    try {
      const { pickDriveFiles } = await import("@/lib/drive");
      const files = await pickDriveFiles({ signal, onOpen: () => setOpen(true) });
      setOpen(false);
      // Closed now, so leaving the page has nothing to close.
      picking.current = undefined;
      if (files.length > 0) {
        const result = await addDriveFiles({ spaceId, files });
        if (result.error) setError(result.error);
        else setAdded(files.length);
      }
    } catch (error) {
      const known = (error as { problem?: keyof typeof PROBLEMS }).problem;
      setProblem(known && known in PROBLEMS ? known : "failed");
    }
    setOpen(false);
    setBusy(false);
  }

  return (
    <>
      <Button variant="outline" disabled={busy} onClick={add}>
        <GoogleDriveLogoIcon aria-hidden data-icon="inline-start" />
        <Say k={busy ? "drive.opening" : "drive.add"} />
      </Button>
      {open &&
        createPortal(
          // Above Google's window, which is at 1001.
          <Button
            variant="outline"
            className="fixed top-1 right-4 z-[1002] bg-background"
            onClick={() => picking.current?.abort()}
          >
            <XIcon aria-hidden data-icon="inline-start" />
            <Say k="drive.close" />
          </Button>,
          document.body,
        )}
      {/* On a line of their own, under the buttons. */}
      <div className="order-last basis-full">
        <ErrorText>{problem && problem !== "closed" ? <Say k={PROBLEMS[problem]} /> : error}</ErrorText>
        <p role="status" className="font-semibold empty:hidden">
          {added > 0 && <Say k="files.added" args={[added]} />}
          {problem === "closed" && <Say k="drive.closed" />}
        </p>
      </div>
    </>
  );
}
