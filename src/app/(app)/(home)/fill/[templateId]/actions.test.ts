import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser, releaseAiTurn } from "@/db";
import { releaseTurn } from "@/db/ai-turns";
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
const answer = vi.fn<(prompt: string) => Promise<AiAnswer>>();

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.clearAllMocks();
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
  vi.mocked(releaseAiTurn).mockImplementation((id) => releaseTurn(db, ana.id, id));
  vi.mocked(aiSettings).mockReturnValue({ enabled: true, limit: 2, timeZone: "Asia/Manila" });
  vi.mocked(aiProvider).mockReturnValue({ name: "Fake", answer });
  answer.mockResolvedValue({ status: "ok", text: "1. A question", cut: false });
});

const ask = (input: Record<string, unknown> = {}) =>
  writeWithAi({ templateId, spaceId: null, details: "Photosynthesis, 10 items", ...input });

test("builds the prompt on the server and gives the answer, counting one turn", async () => {
  expect(await ask()).toEqual({ answer: "1. A question", cut: false, left: 1 });
  const prompt = answer.mock.calls[0][0];
  expect(prompt).toContain("Make this for me: Quiz.");
  expect(prompt).toContain("Photosynthesis, 10 items");
  expect(prompt).toContain("Put the answer key last.");
  // Her own language setting, read on the server.
  expect(prompt).toContain("Tagalog");
  // Nothing is attached, so the AI must not wait for files.
  expect(prompt).toContain("No photos or files come with this prompt.");
  expect(prompt).not.toContain("ask me before you start");
  expect(await db.$count(aiRequests, eq(aiRequests.ownerId, ana.id))).toBe(1);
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
    error: expect.stringContaining("today's AI help"),
    left: 0,
  });
  expect(answer).toHaveBeenCalledTimes(2);
});

test.each([
  ["busy", "busy right now"],
  ["too-long", "too long for AI help"],
  ["failed", "did not work this time"],
] as const)("a %s answer is a kind message and uses no turn", async (status, message) => {
  answer.mockResolvedValue({ status });
  expect(await ask()).toEqual({ error: expect.stringContaining(message), left: 2 });
  expect(await db.$count(aiRequests, eq(aiRequests.ownerId, ana.id))).toBe(0);
});

test("tries at the same moment get no more answers than the limit", async () => {
  const results = await Promise.all([ask(), ask(), ask()]);
  expect(results.filter((result) => result.answer)).toHaveLength(2);
  expect(await db.$count(aiRequests, eq(aiRequests.ownerId, ana.id))).toBe(2);
});

test("is off with no provider, before it reads anything", async () => {
  vi.mocked(aiProvider).mockReturnValue(null);
  expect(await ask()).toEqual({ error: expect.stringContaining("AI help is off") });
  expect(queryAsUser).not.toHaveBeenCalled();
});

test.each([
  [{ details: "   " }, "Type what the task is."],
  [{ details: "x".repeat(12_001) }, "12,000 characters"],
  [{ templateId: "not-an-id" }, "no longer here"],
])("refuses bad input: %o", async (input, message) => {
  expect(await ask(input)).toEqual({ error: expect.stringContaining(message) });
  expect(answer).not.toHaveBeenCalled();
});

test("stops when nobody is signed in", async () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/sign-in;307;" });
  vi.mocked(requireUser).mockRejectedValue(redirect);
  await expect(ask()).rejects.toBe(redirect);
  expect(answer).not.toHaveBeenCalled();
});
