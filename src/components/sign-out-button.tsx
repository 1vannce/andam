"use client";

import { signOut } from "@/app/auth/actions";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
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
            // A full page load, since Next.js keeps visited pages in memory.
            onSaved: () => window.location.replace("/sign-in"),
          })
        }
      >
        {pending ? "Signing out..." : "Sign out"}
      </Button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
