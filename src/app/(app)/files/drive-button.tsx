"use client";

import { GoogleDriveLogoIcon } from "@phosphor-icons/react/ssr";
import { useLayoutEffect, useState } from "react";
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

  const clear = () => {
    setAdded(0);
    setProblem(undefined);
    setError(undefined);
  };
  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => clear, []);

  async function add() {
    clear();
    setBusy(true);
    try {
      const { pickDriveFiles } = await import("@/lib/drive");
      const files = await pickDriveFiles();
      if (files.length > 0) {
        const result = await addDriveFiles({ spaceId, files });
        if (result.error) setError(result.error);
        else setAdded(files.length);
      }
    } catch (error) {
      const known = (error as { problem?: keyof typeof PROBLEMS }).problem;
      setProblem(known && known in PROBLEMS ? known : "failed");
    }
    setBusy(false);
  }

  return (
    <>
      <Button variant="outline" disabled={busy} onClick={add}>
        <GoogleDriveLogoIcon aria-hidden data-icon="inline-start" />
        <Say k={busy ? "drive.opening" : "drive.add"} />
      </Button>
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
