"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function SignInButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
      {pending ? "Opening Google..." : "Continue with Google"}
    </Button>
  );
}
