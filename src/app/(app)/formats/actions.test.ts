import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { profiles, templates } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { requireUser } from "@/lib/session";
import { OWN_KIND, isEdited, starterFor } from "@/lib/template-sections";
import { addOwnFormat, changeOwnFormat, deleteOwnFormat, editFormat, resetFormat } from "./actions";

// The real actions on a real (in-memory) database, with only the session faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("next/cache");

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
let ben: { id: string; email: string };
let quizId: string;
const starter = starterFor("quiz")!;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.clearAllMocks();
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  [{ id: quizId }] = await db
    .insert(templates)
    .values({ ownerId: ana.id, kind: "quiz", ...starter })
    .returning({ id: templates.id });
  signInAs(ana);
});

function signInAs(user: { id: string; email: string }) {
  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, user.id, query));
}

const saved = async () =>
  (await db.query.templates.findFirst({ where: eq(templates.id, quizId) }))!;

const edit = (changes: Partial<Parameters<typeof editFormat>[0]> = {}) =>
  editFormat({
    id: quizId,
    name: "My quiz",
    parts: starter.sections.map(({ title }, i) => ({ title, instructions: `Part ${i + 1}.` })),
    rules: ["  One rule.  ", "", "Two rule."],
    ...changes,
  });

test("a format's name, part instructions and rules can be edited", async () => {
  expect(await edit()).toEqual({});
  const row = await saved();
  expect(row.name).toBe("My quiz");
  expect(row.rules).toEqual(["One rule.", "Two rule."]);
  expect(row.sections.map((section) => section.instructions)).toEqual(
    starter.sections.map((_, i) => `Part ${i + 1}.`),
  );
  expect(isEdited(row)).toBe(true);
});

test("the parts themselves stay as they are", async () => {
  await edit();
  const row = await saved();
  expect(row.sections.map((section) => section.title)).toEqual(
    starter.sections.map(({ title }) => title),
  );
  // Parts for another shape of format change nothing.
  const gone = { error: expect.stringContaining("no longer here") };
  expect(await edit({ parts: [{ title: "Test items", instructions: "Only this." }] })).toEqual(
    gone,
  );
  const swapped = [...starter.sections]
    .reverse()
    .map(({ title }) => ({ title, instructions: "x" }));
  expect(await edit({ parts: swapped })).toEqual(gone);
  expect((await saved()).name).toBe("My quiz");
});

test("an edit with an empty part or too many rules is refused", async () => {
  const parts = starter.sections.map(({ title }) => ({ title, instructions: " " }));
  expect(await edit({ parts })).toEqual({ error: "Type the instructions for each part." });
  expect(await edit({ name: " " })).toEqual({ error: "Type a name for the format." });
  expect(await edit({ rules: Array.from({ length: 21 }, (_, i) => `Rule ${i}`) })).toEqual({
    error: "Use 20 rules or fewer.",
  });
  expect((await saved()).name).toBe(starter.name);
});

test("one person cannot edit or reset another's format", async () => {
  signInAs(ben);
  expect(await edit()).toEqual({ error: expect.stringContaining("no longer here") });
  expect(await resetFormat({ id: quizId })).toEqual({
    error: expect.stringContaining("no longer here"),
  });
  expect((await saved()).name).toBe(starter.name);
});

test("reset puts back the starting format", async () => {
  await edit();
  expect(await resetFormat({ id: quizId })).toEqual({});
  const row = await saved();
  expect({ name: row.name, sections: row.sections, rules: row.rules }).toEqual(starter);
  expect(isEdited(row)).toBe(false);
});

test("a format with no starting format of its kind cannot be reset", async () => {
  const [{ id }] = await db
    .insert(templates)
    .values({
      ownerId: ana.id,
      name: "Own",
      kind: "own-kind",
      sections: [{ title: "Body", instructions: "Write it." }],
      rules: [],
    })
    .returning({ id: templates.id });
  expect(await resetFormat({ id })).toEqual({ error: expect.stringContaining("no longer here") });
});

test("a part filled with saved details keeps its instructions, and line breaks join", async () => {
  const ilaw = starterFor("lesson-plan-ilaw")!;
  const [{ id }] = await db
    .insert(templates)
    .values({ ownerId: ana.id, kind: "lesson-plan-ilaw", ...ilaw })
    .returning({ id: templates.id });
  expect(
    await editFormat({
      id,
      name: ilaw.name,
      parts: ilaw.sections.map(({ title }) => ({ title, instructions: "First line.\n  Second." })),
      rules: ilaw.rules,
    }),
  ).toEqual({});
  const row = (await db.query.templates.findFirst({ where: eq(templates.id, id) }))!;
  row.sections.forEach((section, i) => {
    const starterPart = ilaw.sections[i];
    expect(section.instructions).toBe(
      starterPart.blank === "saved" ? starterPart.instructions : "First line. Second.",
    );
  });
  expect(ilaw.sections.some((section) => section.blank === "saved")).toBe(true);
});

const own = {
  name: "  Book report  ",
  sections: [
    { title: "Summary", instructions: "Retell the story\n in 150 words." },
    { title: "My reading log", instructions: "My pages read each day.", blank: "result" as const },
    { title: "Cover photo", instructions: "A photo of the book.", blank: "file" as const },
    {
      title: "Name",
      instructions: "The student's name.",
      blank: "saved" as const,
      fields: ["Name"],
    },
  ],
  rules: ["Use simple words.", ""],
};

const row = async (id: string) =>
  (await db.query.templates.findFirst({ where: eq(templates.id, id) }))!;

test("she can make her own format", async () => {
  const result = await addOwnFormat(own);
  expect(result).toEqual({ id: expect.any(String) });
  const saved = await row(result.id!);
  expect(saved).toMatchObject({
    ownerId: ana.id,
    kind: OWN_KIND,
    name: "Book report",
    rules: ["Use simple words."],
  });
  expect(saved.sections).toEqual([
    { title: "Summary", instructions: "Retell the story in 150 words." },
    { title: "My reading log", instructions: "My pages read each day.", blank: "result" },
    { title: "Cover photo", instructions: "A photo of the book.", blank: "file" },
    { title: "Name", instructions: "The student's name.", blank: "saved", fields: ["Name"] },
  ]);
  expect(isEdited(saved)).toBe(false);
});

test("an own format needs parts with their own titles", async () => {
  expect(await addOwnFormat({ ...own, sections: [] })).toEqual({ error: "Add at least one part." });
  expect(
    await addOwnFormat({ ...own, sections: [{ title: " ", instructions: "Write it." }] }),
  ).toEqual({ error: "Type a title for each part." });
  expect(
    await addOwnFormat({
      ...own,
      sections: [
        { title: "Body", instructions: "Write it." },
        { title: "body", instructions: "Again." },
      ],
    }),
  ).toEqual({ error: "Give each part its own title." });
  expect(
    await addOwnFormat({
      ...own,
      sections: [{ title: "Name", instructions: "Name.", blank: "saved" }],
    }),
  ).toEqual({ error: "This is no longer here. Reload the page." });
  expect(
    await db.query.templates.findMany({
      where: and(eq(templates.ownerId, ana.id), eq(templates.kind, OWN_KIND)),
    }),
  ).toEqual([]);
});

test("she can change all of her own format, and delete it", async () => {
  const { id } = await addOwnFormat(own);
  expect(
    await changeOwnFormat({
      id: id!,
      name: "Book review",
      sections: [{ title: "Review", instructions: "What I liked." }],
      rules: [],
    }),
  ).toEqual({});
  expect(await row(id!)).toMatchObject({
    name: "Book review",
    sections: [{ title: "Review", instructions: "What I liked." }],
    rules: [],
  });
  await expect(deleteOwnFormat({ id: id! })).rejects.toThrow("NEXT_REDIRECT");
  expect(await db.query.templates.findFirst({ where: eq(templates.id, id!) })).toBeUndefined();
});

test("a starting format cannot be changed in full or deleted as an own format", async () => {
  const gone = { error: "This is no longer here. Reload the page." };
  expect(
    await changeOwnFormat({
      id: quizId,
      name: "Quiz",
      sections: [{ title: "Only part", instructions: "One." }],
      rules: [],
    }),
  ).toEqual(gone);
  expect(await deleteOwnFormat({ id: quizId })).toEqual(gone);
  expect((await saved()).sections).toEqual(starter.sections);
});

test("another user's own format is not changed or deleted", async () => {
  const { id } = await addOwnFormat(own);
  signInAs(ben);
  const gone = { error: "This is no longer here. Reload the page." };
  expect(await changeOwnFormat({ id: id!, ...own, name: "Mine now" })).toEqual(gone);
  expect(await deleteOwnFormat({ id: id! })).toEqual(gone);
  expect((await row(id!)).name).toBe("Book report");
});
