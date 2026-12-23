"use client";

import { useLayoutEffect, useState } from "react";
import { signOut } from "@/app/auth/actions";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { clearDrafts, hasUnsaved } from "@/lib/device-store";
import { useSave } from "@/lib/use-save";

export function SignOutButton({
  variant = "outline",
}: {
  variant?: "default" | "outline";
}) {
  const { pending, error, save } = useSave();
  // Asked once, only when there is text here that was not saved.
  const [asking, setAsking] = useState(false);
  // Leaving the page is a no.
  useLayoutEffect(() => () => setAsking(false), []);
  return (
    <div className="space-y-3">
      {asking && (
        <p role="status" className="font-semibold">
          <Say k="signOut.unsaved" />
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={variant}
          disabled={pending}
          onClick={() => {
            if (!asking && hasUnsaved()) return setAsking(true);
            // First, so private text is gone whatever the server answers.
            clearDrafts();
            setAsking(false);
            save(signOut, {
              // A full page load, since Next.js keeps visited pages in memory.
              onSaved: () => window.location.replace("/sign-in"),
              // The session may have ended already. Then a reload leads to the sign-in page.
              onFailed: () => {
                if (navigator.onLine) window.location.reload();
              },
            });
          }}
        >
          <Say k={pending ? "signOut.busy" : asking ? "signOut.yes" : "signOut.start"} />
        </Button>
        {asking && !pending && (
          <Button variant="ghost" onClick={() => setAsking(false)}>
            <Say k="signOut.stay" />
          </Button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
