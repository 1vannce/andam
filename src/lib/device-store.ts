import { dropDrivePass } from "./drive-pass";
import { useSyncExternalStore } from "react";

// Small text values kept in this browser only. Nothing here reaches the server.

const DRAFTS = "andam:draft:";
// Each account has its own drafts, so two people can share a device.
export const draftKey = (userId: string, templateId: string, field: string) =>
  `${DRAFTS}${userId}:${templateId}:${field}`;
export const welcomeKey = (userId: string) => `andam:welcome-seen:${userId}`;
// The page tours (src/lib/tour.ts), as JSON. Not private, so sign-out keeps it.
export const tourKey = (userId: string) => `andam:tour:${userId}`;
// Set once the three steps are hidden (src/app/(app)/three-steps.tsx).
export const stepsKey = (userId: string) => `andam:steps:${userId}`;
// The formats opened last, for "Used lately" on Formats. Named as a draft, so sign-out
// removes it.
export const recentKey = (userId: string) => draftKey(userId, "formats", "recent");
// "1" once the user ticked that they are 18 or older, for the built-in AI. Named as a draft,
// so sign-out removes it and the next person on this device is asked.
export const adultKey = (userId: string) => draftKey(userId, "ai", "adult");
// The paper size picked last for a download.
export const PAPER_KEY = "andam:paper";

// Used only when the browser blocks or runs out of storage, so typing still works.
const fallback = new Map<string, string>();
const listeners = new Set<() => void>();

// The stored text now, for code that runs outside of render.
export function read(key: string): string | null {
  try {
    return fallback.get(key) ?? localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function store(key: string, value: string | null) {
  fallback.delete(key);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    if (value !== null) fallback.set(key, value);
  }
  listeners.forEach((listener) => listener());
}

// The IDs of the last formats opened, the newest first.
export const readRecent = (stored: string | null | undefined) =>
  stored ? stored.split(",") : [];
export function noteOpened(userId: string, templateId: string) {
  const key = recentKey(userId);
  const others = readRecent(read(key)).filter((id) => id !== templateId);
  store(key, [templateId, ...others].slice(0, 3).join(","));
}

// Drafts that only remember a choice or what was done, so losing them loses no work.
const NO_WORK = ["space", "asked", "recent", "adult", "used", "step", "send"];

// The task on a format's page stays there after its answer is saved, to change and send
// again. "used" keeps the text that was saved for, so it does not count as unfinished.
const isUsed = (key: string) =>
  key.endsWith(":details") && read(key) === read(key.replace(/details$/, "used"));
export const markUsed = (userId: string, templateId: string, details: string) =>
  store(draftKey(userId, templateId, "used"), details || null);
// Whether a format's page has a task or an answer that is not finished.
export function hasStarted(userId: string, templateId: string) {
  const details = draftKey(userId, templateId, "details");
  return Boolean((read(details) && !isUsed(details)) || read(draftKey(userId, templateId, "answer")));
}

// Whether this device keeps text that signing out would lose.
export const hasUnsaved = () =>
  allKeys().some(
    (key) =>
      key.startsWith(DRAFTS) &&
      !NO_WORK.includes(key.split(":").at(-1)!) &&
      Boolean(read(key)?.trim()) &&
      !isUsed(key),
  );

let clears = 0;
// For an answer that comes back late: says if the drafts were removed since this was called.
export function draftsCleared() {
  const before = clears;
  return () => clears !== before;
}

// Called at sign-out. Removes every draft on this device.
export const clearDrafts = () => clearKeys(DRAFTS);

// Called when the account is deleted. Nothing of it stays: drafts, tours and the rest.
export const clearDevice = () => clearKeys("andam:");

function clearKeys(start: string) {
  clears++;
  dropDrivePass();
  for (const key of allKeys()) if (key.startsWith(start)) store(key, null);
}

function allKeys(): string[] {
  const keys = [...fallback.keys()];
  try {
    keys.push(...Object.keys(localStorage));
  } catch {
    // Storage is blocked, so there is nothing in it.
  }
  return keys;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed something.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// The stored text, null when there is none, or undefined while the page is still
// the server's version, which cannot know.
export const useStored = (key: string): string | null | undefined =>
  useSyncExternalStore<string | null | undefined>(
    subscribe,
    () => read(key),
    () => undefined,
  );
