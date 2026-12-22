import { useLayoutEffect, useState } from "react";

// Copies text, and says how it went. "blocked" when the browser refuses, or the page is not
// on https: the text then has to be on the page, to copy by hand.
export function useCopy() {
  const [copied, setCopied] = useState<"copied" | "blocked">();
  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setCopied(undefined), []);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("copied");
    } catch {
      setCopied("blocked");
    }
  }
  return { copied, copy };
}
