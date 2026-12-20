"use client";

import { useSyncExternalStore } from "react";
import { localDate } from "./tasks";

// The day, weekday and minute on this device, as one text so it only changes once a
// minute. Looked at again when the app comes back to the screen, since a phone can
// keep it open past midnight. The server leaves it unknown: its day may not be hers.
export function useNow(): { date: string; day: number; minutes: number } | undefined {
  const now = useSyncExternalStore(
    (onChange) => {
      document.addEventListener("visibilitychange", onChange);
      const timer = setInterval(onChange, 30_000);
      return () => {
        document.removeEventListener("visibilitychange", onChange);
        clearInterval(timer);
      };
    },
    () => {
      const at = new Date();
      return `${localDate(at)} ${at.getDay()} ${at.getHours() * 60 + at.getMinutes()}`;
    },
    () => undefined,
  );
  if (!now) return undefined;
  const [date, day, minutes] = now.split(" ");
  return { date, day: Number(day), minutes: Number(minutes) };
}
