import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { groupStudy, listStudy } from "@/app/(app)/study/list-study";
import { queryAsUser, releaseAiTurn, takeAiTurn } from "@/db";
import { releaseTurn, takeTurn } from "@/db/ai-turns";
import { asUser, type Db } from "@/db/as-user";
import { aiRequests, items, profiles, spaces, studySetItems, studySets, templates } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { aiProvider, aiSettings, type AiAnswer } from "@/lib/ai";
import { requireUser } from "@/lib/session";
import { translateMessage } from "@/lib/text";
import { NOTE_KIND, readWork } from "@/lib/work";
import core from "../../../seed/packs/core.json";
import { makeFromWork } from "./actions";
import { MAX_SOURCE, sourceLength } from "./make";

// The real action on a real (in-memory) database, with the session and the AI faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("@/lib/ai");
vi.mock("next/cache");

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
let ben: { id: string; email: string };
let workId: string;
let spaceId: string;
const DAY = "2026-12-20";
const SETTINGS = { enabled: true, limit: 2, total: 10, timeZone: "Asia/Manila" };
const answer = vi.fn<(prompt: string) => Promise<AiAnswer>>();

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.clearAllMocks();
  // The app's total counts everyone, so each test starts with nobody's turns.
  await db.delete(aiRequests);
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  [{ id: spaceId }] = await db
    .insert(spaces)
    .values({ ownerId: ana.id, name: "Biology" })
    .returning({ id: spaces.id });
  await db.insert(templates).values([
    {
      ownerId: ana.id,
      name: "Flashcards",
      kind: "flashcards",
      sections: [{ title: "Cards", instructions: "A table of cards." }],
      rules: ["One idea a card."],
    },
    {
      ownerId: ana.id,
      name: "Quiz with answer key",
      kind: "quiz",
      sections: [{ title: "Test items", instructions: "Write the items." }],
      rules: [],
    },
  ]);
  [{ id: workId }] = await db
    .insert(items)
    .values({
      ownerId: ana.id,
      spaceId,
      kind: "work",
      title: "Cell notes",
      content: {
        text: "The cell membrane controls what goes in and out.",
        templateKind: "reviewer",
      },
    })
    .returning({ id: items.id });
  signInAs(ana);
  vi.mocked(takeAiTurn).mockImplementation((action, rules) =>
    takeTurn(db, ana.id, action, rules),
  );
  vi.mocked(releaseAiTurn).mockImplementation((id) => releaseTurn(db, ana.id, id));
  vi.mocked(aiSettings).mockReturnValue(SETTINGS);
  vi.mocked(aiProvider).mockReturnValue({ name: "Fake", answer });
  answer.mockResolvedValue({ status: "ok", text: "| Front | Back |", cut: false });
});

function signInAs(user: { id: string; email: string }) {
  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, user.id, query));
}

const made = async (id: string) => (await db.query.items.findFirst({ where: eq(items.id, id) }))!;

test("makes flashcards from the saved text and saves them in the same subject", async () => {
  const result = await makeFromWork({ adult: true, workIds: [workId], kind: "flashcards", savedOn: DAY });
  expect(result).toEqual({ id: expect.any(String), cut: false });
  // Every page kept in the browser shows the new set, not only this one.
  expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  const prompt = answer.mock.calls[0][0];
  expect(prompt).toContain("Make this for me: Flashcards.");
  expect(prompt).toContain("The cell membrane controls what goes in and out.");
  expect(prompt).toContain("For: Biology");
  expect(prompt).toContain("One idea a card.");
  // A short text gets few cards, not repeats or made-up ones up to the format's count.
  expect(prompt).toContain("is the most to write, not a number to reach");
  expect(prompt).toContain("Add no fact, term or example that is not in it");

  const row = await made(result.id!);
  expect(row).toMatchObject({
    ownerId: ana.id,
    spaceId,
    kind: "work",
    title: "Flashcards: Cell notes",
    content: expect.objectContaining({ savedOn: DAY, formatName: "Flashcards" }),
  });
  expect(readWork(row.content)).toMatchObject({
    text: "| Front | Back |",
    templateKind: "flashcards",
  });
  expect(await db.query.aiRequests.findMany()).toMatchObject([
    { ownerId: ana.id, action: "flashcards" },
  ]);
});

const flashcards = core.formats.find(({ kind }) => kind === "flashcards")!;

test.each([
  ["as it is now", flashcards.rules],
  ["from an older copy", ["Write 20 cards, or the number the user asks for.", "Keep each side short."]],
])("leaves out the format's own count of cards, %s", async (_, rules) => {
  await db.update(templates).set({ rules }).where(eq(templates.kind, "flashcards"));
  await makeFromWork({ adult: true, workIds: [workId], kind: "flashcards", savedOn: DAY });
  const prompt = answer.mock.calls[0][0];
  expect(prompt).not.toMatch(/Write \d+ cards/);
  expect(prompt).toContain("only the 40 most important");
  expect(prompt).toContain(`- ${rules.at(-1)}`);
  // The limit is a rule, since the prompt says to follow the rules exactly.
  expect(prompt.indexOf("Write one card for each fact")).toBeGreaterThan(prompt.indexOf("## Rules"));
});

test("keeps a count of cards the user set", async () => {
  const rules = ["Write 10 cards."];
  await db.update(templates).set({ rules }).where(eq(templates.kind, "flashcards"));
  await makeFromWork({ adult: true, workIds: [workId], kind: "flashcards", savedOn: DAY });
  expect(answer.mock.calls[0][0]).toContain("- Write 10 cards.");
  expect(answer.mock.calls[0][0]).not.toContain("40 most important");
});

test.each([undefined, false])("refuses without the yes to being 18 or older: %s", async (adult) => {
  expect(await makeFromWork({ adult, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    error: expect.stringContaining("18 or older"),
  });
  expect(takeAiTurn).not.toHaveBeenCalled();
  expect(answer).not.toHaveBeenCalled();
});

test("makes a quiz with the user's quiz format", async () => {
  const result = await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY });
  expect(answer.mock.calls[0][0]).toContain("Make this for me: Quiz with answer key.");
  expect(answer.mock.calls[0][0]).not.toContain("number to reach");
  expect((await made(result.id!)).title).toBe("Quiz with answer key: Cell notes");
});

test("never reads another user's work", async () => {
  signInAs(ben);
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    error: expect.stringContaining("no longer here"),
  });
  expect(answer).not.toHaveBeenCalled();
});

test("refuses a work too long for the AI, before it takes a turn", async () => {
  await db
    .update(items)
    .set({ content: { text: "x".repeat(12_001), templateKind: "reviewer" } })
    .where(eq(items.id, workId));
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    error: expect.stringContaining("12,000 characters"),
  });
  expect(answer).not.toHaveBeenCalled();
  expect(await db.$count(aiRequests, eq(aiRequests.ownerId, ana.id))).toBe(0);
});

test("says so when the user has no format of that kind", async () => {
  await db.delete(templates).where(and(eq(templates.ownerId, ana.id), eq(templates.kind, "quiz")));
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    error: "This format is not in your formats yet.",
  });
});

test("a failed answer saves nothing and gives the turn back", async () => {
  answer.mockResolvedValue({ status: "busy" });
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "flashcards", savedOn: DAY })).toEqual({
    share: { left: 2, limit: 2, sharedUsedUp: false },
    error: expect.stringContaining("busy right now"),
  });
  expect(await db.$count(items, eq(items.ownerId, ana.id))).toBe(1);
  expect(await db.$count(aiRequests, eq(aiRequests.ownerId, ana.id))).toBe(0);
});

test("the AI's own limit of a day says today, never a minute", async () => {
  answer.mockResolvedValue({ status: "day-used-up" });
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    share: { left: 0, limit: 2, sharedUsedUp: true },
    error: "The free AI is used up for today. Try again tomorrow.",
  });
  expect(await db.$count(aiRequests)).toBe(0);
});

test("makes a quiz from a note the user wrote", async () => {
  await db
    .update(items)
    .set({ content: { text: "Cells divide by mitosis.", templateKind: NOTE_KIND } })
    .where(eq(items.id, workId));
  expect((await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).id).toBeTruthy();
  expect(answer.mock.calls[0][0]).toContain("Cells divide by mitosis.");
  // Study shows it to practice with, under the note's own subject.
  const groups = groupStudy(await asUser(db, ana.id, listStudy));
  expect(groups).toHaveLength(1);
  expect(groups[0]).toMatchObject({
    name: "Biology",
    toRead: [{ title: "Cell notes" }],
    toPractice: [{ title: "Quiz with answer key: Cell notes" }],
  });
});

test("makes one from several notes of a study set, and puts it in the set", async () => {
  const [set] = await db
    .insert(studySets)
    .values({ ownerId: ana.id, title: "Midterm", spaceId })
    .returning({ id: studySets.id });
  const [other] = await db
    .insert(items)
    .values({
      ownerId: ana.id,
      kind: "work",
      title: "My note",
      content: { text: "Plants have a cell wall.", templateKind: NOTE_KIND },
    })
    .returning({ id: items.id });
  const input = { adult: true as const, workIds: [workId, other.id], kind: "quiz" as const, savedOn: DAY };
  const result = await makeFromWork({ ...input, setId: set.id });
  expect(result).toEqual({ id: expect.any(String), cut: false });
  const prompt = answer.mock.calls[0][0];
  expect(prompt).toContain("The cell membrane controls");
  expect(prompt).toContain("Plants have a cell wall.");
  expect(await made(result.id!)).toMatchObject({ title: "Quiz with answer key: Midterm", spaceId });
  expect(
    await db.select({ id: studySetItems.itemId }).from(studySetItems).where(eq(studySetItems.setId, set.id)),
  ).toEqual([{ id: result.id }]);

  // A set deleted while the AI writes: the work is still saved.
  answer.mockImplementationOnce(async () => {
    await db.delete(studySets).where(eq(studySets.id, set.id));
    return { status: "ok", text: "1. A", cut: false };
  });
  const late = await makeFromWork({ ...input, setId: set.id });
  expect(late).toEqual({ id: expect.any(String), cut: false, error: expect.stringContaining("It is saved") });

  // A set that is gone stops it before the AI is asked.
  answer.mockClear();
  expect((await makeFromWork({ ...input, setId: set.id })).error).toBeTruthy();
  expect(answer).not.toHaveBeenCalled();
});

test("the titles of several notes count too", () => {
  const work = { title: "x".repeat(200), length: 300 };
  expect(sourceLength([work])).toBe(300);
  expect(sourceLength(Array(30).fill(work))).toBeGreaterThan(MAX_SOURCE);
});

test("stops at the daily limit", async () => {
  await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY });
  await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY });
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    share: { left: 0, limit: 2, sharedUsedUp: false },
    error: expect.stringContaining("none left today"),
  });
  expect(answer).toHaveBeenCalledTimes(2);
});

test("stops at the app's total, and names no button that Study does not have", async () => {
  vi.mocked(aiSettings).mockReturnValue({ ...SETTINGS, total: 1 });
  await db.insert(aiRequests).values({ ownerId: ben.id });
  const { error } = await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY });
  expect(error).toBe("The free AI is used up for today. Try again tomorrow.");
  expect(translateMessage("ceb", error!)).not.toBe(error);
  expect(answer).not.toHaveBeenCalled();
});

test("gives the turn back when the new work cannot be saved", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  // The first query reads the work, and the second saves the new one.
  vi.mocked(queryAsUser)
    .mockImplementationOnce((query) => asUser(db, ana.id, query))
    .mockRejectedValueOnce(new Error("offline"));
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    error: "Not saved. Please try again.",
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(await db.$count(aiRequests)).toBe(0);
  log.mockRestore();
});

test("is off with no provider, and refuses an unknown kind", async () => {
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "essay", savedOn: DAY })).toEqual({
    error: expect.stringContaining("no longer here"),
  });
  vi.mocked(aiProvider).mockReturnValue(null);
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    error: "The built-in AI is off for now.",
  });
  expect(answer).not.toHaveBeenCalled();
});

test("makes only from notes or a reviewer, before it takes a turn", async () => {
  await db
    .update(items)
    .set({ content: { text: "Dear Ma'am,", templateKind: "letter" } })
    .where(eq(items.id, workId));
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    error: expect.stringContaining("no longer here"),
  });
  expect(answer).not.toHaveBeenCalled();
});

test("a cut answer is still saved, and says so", async () => {
  answer.mockResolvedValue({ status: "ok", text: "1. Part of a quiz", cut: true });
  expect(await makeFromWork({ adult: true, workIds: [workId], kind: "quiz", savedOn: DAY })).toEqual({
    id: expect.any(String),
    cut: true,
  });
});
