import { afterEach, expect, test, vi } from "vitest";
import {
  adultKey,
  clearDevice,
  clearDrafts,
  draftKey,
  draftsCleared,
  hasStarted,
  hasUnsaved,
  markUsed,
  noteOpened,
  read,
  readRecent,
  recentKey,
  store,
  welcomeKey,
} from "./device-store";

// A stand-in where, as in a browser, the stored keys are the object's own keys.
function fakeStorage() {
  const storage: Record<string, string> = {};
  Object.defineProperties(storage, {
    getItem: { value: (key: string) => storage[key] ?? null },
    setItem: { value: (key: string, value: string) => void (storage[key] = value) },
    removeItem: { value: (key: string) => void delete storage[key] },
  });
  vi.stubGlobal("localStorage", storage);
  return storage;
}
afterEach(() => vi.unstubAllGlobals());

test("each account and template has its own draft", () => {
  const keys = [
    draftKey("ana", "lab", "details"),
    draftKey("ben", "lab", "details"),
    draftKey("ana", "physics", "details"),
  ];
  expect(new Set(keys).size).toBe(3);
});

test("clearing drafts keeps everything else on the device", () => {
  const storage = fakeStorage();
  store(draftKey("ana", "lab", "details"), "private");
  store(draftKey("ben", "lab", "space"), "private");
  store(adultKey("ana"), "1");
  store(welcomeKey("ana"), "1");
  storage.other = "x";
  clearDrafts();
  expect(Object.keys(storage)).toEqual([welcomeKey("ana"), "other"]);
});

test("only text that was typed or pasted counts as not saved", () => {
  fakeStorage();
  store(draftKey("ana", "lab", "space"), "biology");
  store(draftKey("ana", "lab", "asked"), "1");
  store(draftKey("ana", "lab", "details"), " ");
  store(adultKey("ana"), "1");
  store(welcomeKey("ana"), "1");
  noteOpened("ana", "lab");
  expect(hasUnsaved()).toBe(false);
  store(draftKey("ana", "lab", "details"), "Make Activity 4");
  expect(hasUnsaved()).toBe(true);
  expect(hasStarted("ana", "lab")).toBe(true);
  // The task stays on the page once its answer is saved, and is finished until it changes.
  markUsed("ana", "lab", "Make Activity 4");
  expect(hasUnsaved()).toBe(false);
  expect(hasStarted("ana", "lab")).toBe(false);
  store(draftKey("ana", "lab", "details"), "Make Activity 5");
  expect(hasUnsaved()).toBe(true);
  expect(hasStarted("ana", "lab")).toBe(true);
});

test("the last three formats opened are kept, each once, until sign-out", () => {
  fakeStorage();
  const recent = () => readRecent(read(recentKey("ana")));
  expect(recent()).toEqual([]);
  for (const id of ["a", "b", "a", "c", "d"]) noteOpened("ana", id);
  expect(recent()).toEqual(["d", "c", "a"]);
  expect(readRecent(read(recentKey("ben")))).toEqual([]);
  clearDrafts();
  expect(recent()).toEqual([]);
});

test("deleting the account clears all of Andam's own keys, and no others", () => {
  const storage = fakeStorage();
  store(draftKey("ana", "lab", "details"), "private");
  store(welcomeKey("ana"), "1");
  storage.other = "x";
  clearDevice();
  expect(Object.keys(storage)).toEqual(["other"]);
});

test("blocked storage never breaks typing or clearing", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", {
    getItem: blocked,
    setItem: blocked,
    removeItem: blocked,
  });
  expect(() => store(draftKey("ana", "lab", "details"), "x")).not.toThrow();
  expect(() => clearDrafts()).not.toThrow();
});

test("a late answer can tell that the drafts were removed while it was on its way", () => {
  fakeStorage();
  const signedOut = draftsCleared();
  expect(signedOut()).toBe(false);
  clearDrafts();
  expect(signedOut()).toBe(true);
});
