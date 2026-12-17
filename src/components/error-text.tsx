import type { ReactNode } from "react";

// Always on the page, so a screen reader announces the text when it appears.
export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-destructive empty:hidden">
      {children}
    </p>
  );
}
