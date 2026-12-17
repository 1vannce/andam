"use client";

import { signOut } from "@/app/auth/actions";
import { ErrorText } from "@/components/error-text";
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
        onClick={() =>
          save(signOut, {
            onSaved: () => {
              clearDrafts();
              // A full page load, since Next.js keeps visited pages in memory.
              window.location.replace("/sign-in");
            },
          })
        }
      >
        {pending ? "Signing out..." : "Sign out"}
      </Button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
