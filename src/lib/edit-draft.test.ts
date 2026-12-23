import { afterEach, expect, test } from "vitest";
import { clearDrafts, draftKey, read, store } from "./device-store";
import { keepEdit, readEdit } from "./edit-draft";

const key = draftKey("ana", "work-1", "edit");
const saved = { title: "Notes", text: "one" };
afterEach(() => store(key, null));

test("changes are kept until the text is as saved again", () => {
  keepEdit(key, { title: "Notes", text: "one two" }, saved);
  expect(readEdit(key, saved)).toEqual({ title: "Notes", text: "one two", stale: false });
  keepEdit(key, { title: "Notes ", text: "one" }, saved);
  expect(read(key)).toBeNull();
});

test("changes made before a newer save are marked, and gone once saved", () => {
  keepEdit(key, { title: "Notes", text: "one two" }, saved);
  expect(readEdit(key, { title: "Notes", text: "newer" })).toMatchObject({ stale: true });
  expect(readEdit(key, { title: "Notes", text: "one two" })).toBeUndefined();
});

test("signing out removes them, and a broken value is ignored", () => {
  keepEdit(key, { title: "Notes", text: "private" }, saved);
  clearDrafts();
  expect(readEdit(key, saved)).toBeUndefined();
  for (const broken of ["{", "null", "{}", '{"title":"a","text":"b"}']) {
    store(key, broken);
    expect(readEdit(key, saved)).toBeUndefined();
  }
});
