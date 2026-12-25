import type { ReactNode } from "react";
import { SayMessage } from "@/components/say";

// Always on the page, so a screen reader announces the text when it appears.
// A message from the server is in English. It shows in the device's language.
export function ErrorText({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-destructive empty:hidden">
      {typeof children === "string" ? <SayMessage message={children} /> : children}
    </p>
  );
}
