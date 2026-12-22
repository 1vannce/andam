import { useEffect, useState } from "react";

// How much shorter the visible part of the page must get to be a keyboard, and not the
// browser's own bars.
const KEYBOARD = 150;

// Where the top of a phone's keyboard is, in px from the top of the window, while it is
// open and `on`. A phone draws its keyboard over the page, so "bottom: 0" is behind it.
export function useKeyboardEdge(on: boolean): number | null {
  const [edge, setEdge] = useState<number | null>(null);

  useEffect(() => {
    const seen = window.visualViewport;
    if (!on || !seen) return;
    const measure = () => {
      // The page zoomed in with two fingers is shorter too.
      const open =
        seen.scale < 1.05 && document.documentElement.clientHeight - seen.height > KEYBOARD;
      setEdge(open ? Math.round(seen.offsetTop + seen.height) : null);
    };
    measure();
    seen.addEventListener("resize", measure);
    seen.addEventListener("scroll", measure);
    return () => {
      seen.removeEventListener("resize", measure);
      seen.removeEventListener("scroll", measure);
      setEdge(null);
    };
  }, [on]);

  return edge;
}
