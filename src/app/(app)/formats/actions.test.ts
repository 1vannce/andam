import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { templates } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { requireUser } from "@/lib/session";
import { isEdited, starterFor } from "@/lib/template-sections";
import { editFormat, resetFormat } from "./actions";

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
  expect(await edit({ parts: [{ title: "Test items", instructions: "Only this." }] })).toEqual(gone);
  const swapped = [...starter.sections].reverse().map(({ title }) => ({ title, instructions: "x" }));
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
