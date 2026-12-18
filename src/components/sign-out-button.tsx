"use client";

import { signOut } from "@/app/auth/actions";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { clearDrafts } from "@/lib/device-store";
import { useSave } from "@/lib/use-save";

export function SignOutButton({
  variant = "outline",
}: {
  variant?: "default" | "outline";
}) {
  const { pending, error, save } = useSave();
  return (
    <div className="space-y-3">
      <Button
        variant={variant}
        disabled={pending}
        onClick={() => {
          // First, so private text is gone whatever the server answers.
          clearDrafts();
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
        <Say k={pending ? "signOut.busy" : "signOut.start"} />
      </Button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
