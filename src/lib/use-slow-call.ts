import { useLayoutEffect, useRef, useState } from "react";

// For a call that can take most of a minute, such as to the AI. React holds back page
// changes while a transition runs, so this keeps its own busy state and the menu works.
export function useSlowCall() {
  const [pending, setPending] = useState(false);
  const visit = useRef(0);
  // Next.js keeps a page in memory after leaving it.
  useLayoutEffect(() => () => void visit.current++, []);

  // `run` handles its own errors. `left` says if the page was left since the call began.
  async function call(run: (left: () => boolean) => Promise<void>) {
    const at = visit.current;
    setPending(true);
    await run(() => visit.current !== at).finally(() => setPending(false));
  }
  return { pending, call };
}
