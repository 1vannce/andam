import { afterEach, expect, test, vi } from "vitest";
import { clearDrafts, draftKey, store, welcomeKey } from "./device-store";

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
  store(welcomeKey("ana"), "1");
  storage.other = "x";
  clearDrafts();
  expect(Object.keys(storage)).toEqual([welcomeKey("ana"), "other"]);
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
