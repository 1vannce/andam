"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// A button that is off with no answers left cannot ask the server again. So when the user comes
// back to the tab or the app, such as on the next day, the page gets a new count.
export function useFreshCount(isUsedUp: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!isUsedUp) return;
    const onShow = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [isUsedUp, router]);
}
