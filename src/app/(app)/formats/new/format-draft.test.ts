import { expect, test } from "vitest";
import { drawSavedParts } from "@/lib/saved-details";
import { STARTING_FORMATS } from "@/lib/template-sections";
import { en } from "@/lib/text/en";
import { MAX_PARTS, MAX_RULE, MAX_RULES } from "../limits";
import { ownFormatSchema } from "../own-format";
import {
  addEmpty,
  addReady,
  canPutHeader,
  headerOf,
  linesOf,
  problemOf,
  putHeader,
  readDraft,
  repeated,
  takeHeader,
  toDraft,
  toggleLine,
  toSections,
  type Part,
} from "./format-draft";

const EMPTY = toDraft({ name: "", sections: [{ title: "", instructions: "" }], rules: [] });
const part = (key: number, title: string, blank: "ai" | "file" = "ai"): Part => ({
  key,
  title,
  instructions: "Write it.",
  blank,
});
const titles = (parts: Part[]) => parts.map(({ title }) => title);
const starting = (kindOrName: string) => STARTING_FORMATS.find(({ name }) => name === kindOrName)!;

test("every starting format goes through the form with nothing changed", () => {
  for (const { name, sections, rules } of STARTING_FORMATS) {
    const draft = toDraft({ name, sections, rules });
    expect(toSections(draft.parts), name).toEqual(sections);
    expect(linesOf(draft.rules), name).toEqual(rules);
  }
});

test("a ready part takes the place of the empty one, then goes after the last", () => {
  const first = addReady(EMPTY.parts, { title: "Introduction", instructions: "Say it." });
  expect(titles(first.parts)).toEqual(["Introduction"]);
  const second = addReady(first.parts, { title: "Steps", instructions: "List them." });
  expect(titles(second.parts)).toEqual(["Introduction", "Steps"]);
  expect(second.parts.at(-1)!.key).toBe(second.key);
  // A last part with anything typed in it stays.
  const typed = [{ ...EMPTY.parts[0], instructions: "Mine" }];
  expect(addReady(typed, { title: "Steps", instructions: "x" }).parts).toHaveLength(2);
});

test("a new part never takes the key of another", () => {
  const parts = addEmpty([part(4, "A"), part(1, "B")]);
  expect(new Set(parts.map(({ key }) => key)).size).toBe(3);
});

test("two parts with one heading are found, at the one she can type in", () => {
  expect(repeated([part(0, "Body"), part(1, "Steps")])).toBeUndefined();
  expect(repeated([part(0, ""), part(1, " ")])).toBeUndefined();
  expect(repeated([part(0, "Body"), part(1, " body ")])).toBe(1);
  expect(repeated(putHeader([part(0, "header")]))).toBe(0);
});

test("her name and class details go on top, and the app may save and draw them", () => {
  const parts = putHeader([part(0, "Body"), part(1, "Photos", "file")]);
  expect(titles(parts)).toEqual(["Header", "Body", "Photos"]);
  const saved = ownFormatSchema.parse({ name: "Mine", sections: toSections(parts), rules: [] });
  const { top, bottom } = drawSavedParts(saved.sections, {}, "2026-01-15");
  expect(top).toHaveLength(1);
  expect(bottom).toEqual([]);
  expect(titles(takeHeader(parts))).toEqual(["Body", "Photos"]);
  expect(headerOf(takeHeader(parts))).toBeUndefined();
});

test("a copy's own header comes back as it was, under a letterhead", () => {
  const copy = toDraft(starting("Lab worksheet")).parts;
  const header = headerOf(copy)!;
  expect(header.fields).toContain("Program");
  expect(toSections(putHeader(takeHeader(copy), header))).toEqual(toSections(copy));

  // A letterhead and a "Prepared by" at the end are not her header.
  const plan = toDraft(starting("Semi-detailed lesson plan")).parts;
  expect(headerOf(plan)).toBeUndefined();
  const both = putHeader(plan);
  expect(titles(both).slice(0, 2)).toEqual([plan[0].title, "Header"]);
  expect(both.at(-1)).toEqual(plan.at(-1));
});

test("a header she moved down goes up again, and is never there twice", () => {
  const [header, body] = putHeader([part(0, "Body")]);
  const moved = [body, header];
  expect(headerOf(moved)).toBeUndefined();
  expect(putHeader(moved)).toEqual([header, body]);
});

test("a full format has no room for a header, but one lower down can go up", () => {
  const full = Array.from({ length: MAX_PARTS }, (_, i) => part(i, `Part ${i}`));
  expect(canPutHeader(full)).toBe(false);
  expect(canPutHeader(full.slice(1))).toBe(true);
  const [header, ...rest] = putHeader(full.slice(1));
  const lower = [...rest, header];
  expect(canPutHeader(lower)).toBe(true);
  expect(putHeader(lower)).toHaveLength(MAX_PARTS);
});

test("what the server would refuse is found before the check, in the same words", () => {
  const good = { name: "Mine", parts: [part(0, "Body"), part(1, "Steps")], rules: "Be short" };
  const answer = (draft: typeof good) =>
    ownFormatSchema.safeParse({
      name: draft.name,
      sections: toSections(draft.parts),
      rules: linesOf(draft.rules),
    }).error?.issues[0].message;
  expect(problemOf(good)).toBeUndefined();
  expect(answer(good)).toBeUndefined();

  const lines = (count: number, length: number) => Array(count).fill("x".repeat(length)).join("\n");
  // As long and as many as they may be.
  const most = { ...good, rules: lines(MAX_RULES, MAX_RULE) };
  expect(problemOf(most)).toBeUndefined();
  expect(answer(most)).toBeUndefined();

  const refused = [
    [{ ...good, name: "  " }, { box: "name" }],
    [{ ...good, parts: [part(0, "Body"), part(1, "  ")] }, { box: "title", key: 1 }],
    [{ ...good, parts: [part(0, "Body"), { ...part(1, "Steps"), instructions: " \n " }] }, { box: "what", key: 1 }],
    [{ ...good, parts: [part(0, "Body"), part(1, "body ")] }, { box: "title", key: 1 }],
    [{ ...good, rules: lines(1, MAX_RULE + 1) }, { box: "rules" }],
    [{ ...good, rules: lines(MAX_RULES + 1, 3) }, { box: "rules" }],
  ] as const;
  for (const [draft, at] of refused) {
    const problem = problemOf(draft as typeof good)!;
    expect(problem).toMatchObject(at);
    expect(en[problem.message]).toBe(answer(draft as typeof good));
  }
});

test("a format with only a header keeps one part to fill in", () => {
  const parts = takeHeader(putHeader([]));
  expect(parts).toMatchObject([{ title: "", blank: "ai" }]);
});

test("a ready reminder goes in on its own line, and comes out again", () => {
  expect(toggleLine("", "Be short")).toBe("Be short");
  expect(toggleLine("One page.\n", "Be short")).toBe("One page.\nBe short");
  expect(toggleLine("One page.\nBe short\nNo slang", "Be short")).toBe("One page.\nNo slang");
});

test("a header taken out of a copy is kept with the draft, and comes back whole", () => {
  const copy = toDraft(starting("Lab worksheet"));
  const header = headerOf(copy.parts)!;
  const kept = readDraft(JSON.stringify({ ...copy, parts: takeHeader(copy.parts), header }))!;
  expect(toSections(putHeader(kept.parts, kept.header))).toEqual(toSections(copy.parts));

  // A draft with none, or one that cannot be read, is still a draft.
  for (const bad of [undefined, null, "Header", { ...header, fields: [] }, part(0, "Body")]) {
    const read = readDraft(JSON.stringify({ ...copy, header: bad }));
    expect(read).toEqual(copy);
    expect(read!.header).toBeUndefined();
  }
});

test("a kept draft is read back, and anything else is no draft", () => {
  const draft = { name: "Mine", parts: putHeader([part(0, "Body")]), rules: "Be short\n" };
  expect(readDraft(JSON.stringify(draft))).toEqual(draft);
  const broken = [
    null,
    undefined,
    "",
    "{",
    "[]",
    "3",
    JSON.stringify({ ...draft, parts: [] }),
    JSON.stringify({ ...draft, rules: ["Be short"] }),
    JSON.stringify({ ...draft, parts: [{ ...draft.parts[1], blank: "other" }] }),
    JSON.stringify({ ...draft, parts: [{ ...draft.parts[0], fields: undefined }] }),
  ];
  for (const text of broken) expect(readDraft(text), String(text)).toBeUndefined();
});
