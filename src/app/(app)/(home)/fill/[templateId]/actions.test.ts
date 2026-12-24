import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser, releaseAiTurn, takeAiTurn } from "@/db";
import { releaseTurn, takeTurn } from "@/db/ai-turns";
import { asUser, type Db } from "@/db/as-user";
import { aiRequests, profiles, spaces, templates } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { aiProvider, aiSettings, type AiAnswer } from "@/lib/ai";
import { requireUser } from "@/lib/session";
import { writeWithAi } from "./actions";

// The real action on a real (in-memory) database, with the session and the AI faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("@/lib/ai");

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
let ben: { id: string; email: string };
let templateId: string;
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
  await db.insert(profiles).values([{ ownerId: ana.id, language: "tl" }, { ownerId: ben.id }]);
  [{ id: templateId }] = await db
    .insert(templates)
    .values({
      ownerId: ana.id,
      name: "Quiz",
      kind: "quiz",
      sections: [{ title: "Test items", instructions: "Write the items." }],
      rules: ["Put the answer key last."],
    })
    .returning();
  vi.mocked(requireUser).mockResolvedValue(ana);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, ana.id, query));
  vi.mocked(takeAiTurn).mockImplementation((action, rules) =>
    takeTurn(db, ana.id, action, rules),
  );
  vi.mocked(releaseAiTurn).mockImplementation((id) => releaseTurn(db, ana.id, id));
  vi.mocked(aiSettings).mockReturnValue(SETTINGS);
  vi.mocked(aiProvider).mockReturnValue({ name: "Fake", answer });
  answer.mockResolvedValue({ status: "ok", text: "1. A question", cut: false });
});

const share = (left: number) => ({ left, limit: 2, sharedUsedUp: false });
const ask = (input: Record<string, unknown> = {}) =>
  writeWithAi({ adult: true, templateId, spaceId: null, details: "Photosynthesis, 10 items", ...input });

test("builds the prompt on the server and gives the answer, counting one turn", async () => {
  expect(await ask()).toEqual({ answer: "1. A question", cut: false, share: share(1) });
  const prompt = answer.mock.calls[0][0];
  expect(prompt).toContain("Make this for me: Quiz.");
  expect(prompt).toContain("Photosynthesis, 10 items");
  expect(prompt).toContain("Put the answer key last.");
  // Her own language setting, read on the server.
  expect(prompt).toContain("Tagalog");
  // Nothing is attached, so the AI must not wait for files.
  expect(prompt).toContain("No photos or files come with this prompt.");
  expect(prompt).not.toContain("ask me before you start");
  expect(await db.query.aiRequests.findMany()).toMatchObject([{ ownerId: ana.id, action: "draft" }]);
});

test("adds the subject's name, only for the user's own subject", async () => {
  const [mine] = await db.insert(spaces).values({ ownerId: ana.id, name: "Biology" }).returning();
  const [bens] = await db.insert(spaces).values({ ownerId: ben.id, name: "Secret" }).returning();
  await ask({ spaceId: mine.id });
  expect(answer.mock.calls[0][0]).toContain("For: Biology");

  expect(await ask({ spaceId: bens.id })).toEqual({
    error: expect.stringContaining("no longer here"),
  });
  expect(answer).toHaveBeenCalledTimes(1);
});

test("never uses another user's format", async () => {
  vi.mocked(requireUser).mockResolvedValue(ben);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, ben.id, query));
  expect(await ask()).toEqual({ error: expect.stringContaining("no longer here") });
  expect(answer).not.toHaveBeenCalled();
});

test("stops at the daily limit before it asks the AI", async () => {
  await ask();
  await ask();
  expect(await ask()).toEqual({
    error: expect.stringContaining("You have none left today"),
    share: share(0),
  });
  expect(answer).toHaveBeenCalledTimes(2);
});

test("stops at the app's total before it asks the AI", async () => {
  vi.mocked(aiSettings).mockReturnValue({ ...SETTINGS, total: 1 });
  await db.insert(aiRequests).values({ ownerId: ben.id });
  // The page shows what to do instead. See fill-form.test.tsx.
  expect(await ask()).toEqual({ share: { left: 0, limit: 2, sharedUsedUp: true } });
  expect(answer).not.toHaveBeenCalled();
});

test("a failed try gives the app's last turn back", async () => {
  vi.mocked(aiSettings).mockReturnValue({ ...SETTINGS, total: 1 });
  answer.mockResolvedValue({ status: "busy" });
  expect((await ask()).share).toEqual({ left: 1, limit: 2, sharedUsedUp: false });
});

test("a turn that cannot be taken asks no AI", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(takeAiTurn).mockRejectedValue(new Error("lock timeout"));
  expect(await ask()).toEqual({ error: expect.stringContaining("did not answer this time") });
  expect(answer).not.toHaveBeenCalled();
  log.mockRestore();
});

test.each([
  ["busy", "busy right now"],
  ["too-long", "too long for a draft"],
  ["failed", "did not answer this time"],
] as const)("a %s answer is a kind message and uses no turn", async (status, message) => {
  answer.mockResolvedValue({ status });
  expect(await ask()).toEqual({ error: expect.stringContaining(message), share: share(2) });
  expect(await db.$count(aiRequests, eq(aiRequests.ownerId, ana.id))).toBe(0);
});

test("the AI's own limit of a day says so on the page, and uses no turn", async () => {
  answer.mockResolvedValue({ status: "day-used-up" });
  expect(await ask()).toEqual({ share: { left: 0, limit: 2, sharedUsedUp: true } });
  expect(await db.$count(aiRequests, eq(aiRequests.ownerId, ana.id))).toBe(0);
});

test.each([
  [{ title: "Data", instructions: "Copy it.", blank: "result" as const }, "your own results"],
  [{ title: "Notes", instructions: "Work only from the module the user attaches." }, "from your file"],
])("refuses a draft the AI has no source for, before it takes a turn", async (section, message) => {
  await db.update(templates).set({ sections: [section] }).where(eq(templates.id, templateId));
  expect(await ask()).toEqual({ error: expect.stringContaining(message) });
  expect(takeAiTurn).not.toHaveBeenCalled();
});

test("tries at the same moment get no more answers than the limit", async () => {
  const results = await Promise.all([ask(), ask(), ask()]);
  expect(results.filter((result) => result.answer)).toHaveLength(2);
  expect(await db.$count(aiRequests, eq(aiRequests.ownerId, ana.id))).toBe(2);
});

test("is off with no provider, before it reads anything", async () => {
  vi.mocked(aiProvider).mockReturnValue(null);
  expect(await ask()).toEqual({ error: expect.stringContaining("built-in AI is off") });
  expect(queryAsUser).not.toHaveBeenCalled();
});

test.each([
  [{ adult: undefined }, "18 or older"],
  [{ adult: false }, "18 or older"],
  [{ details: "   " }, "Type what the task is."],
  [{ details: "x".repeat(12_001) }, "12,000 characters"],
  [{ templateId: "not-an-id" }, "no longer here"],
])("refuses bad input: %o", async (input, message) => {
  expect(await ask(input)).toEqual({ error: expect.stringContaining(message) });
  expect(takeAiTurn).not.toHaveBeenCalled();
  expect(answer).not.toHaveBeenCalled();
});

test("stops when nobody is signed in", async () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/sign-in;307;" });
  vi.mocked(requireUser).mockRejectedValue(redirect);
  await expect(ask()).rejects.toBe(redirect);
  expect(answer).not.toHaveBeenCalled();
});
