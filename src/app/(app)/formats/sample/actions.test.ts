import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser, releaseAiTurn, takeAiTurn } from "@/db";
import { releaseTurn, takeTurn } from "@/db/ai-turns";
import { type Db } from "@/db/as-user";
import { aiRequests, profiles } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { aiProvider, aiSettings, type AiProvider } from "@/lib/ai";
import { requireUser } from "@/lib/session";
import { MAX_SAMPLE } from "../limits";
import { formatFromSample } from "./actions";

// The real action on a real (in-memory) database, with the session and the AI faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("@/lib/ai");

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
const SETTINGS = { enabled: true, limit: 2, total: 10, timeZone: "Asia/Manila" };
const answer = vi.fn<AiProvider["answer"]>();

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.clearAllMocks();
  await db.delete(aiRequests);
  ana = await addUser(db, "ana@example.com");
  await db.insert(profiles).values({ ownerId: ana.id });
  vi.mocked(requireUser).mockResolvedValue(ana);
  vi.mocked(takeAiTurn).mockImplementation((action, rules) =>
    takeTurn(db, ana.id, action, rules),
  );
  vi.mocked(releaseAiTurn).mockImplementation((id) => releaseTurn(db, ana.id, id));
  vi.mocked(aiSettings).mockReturnValue(SETTINGS);
  vi.mocked(aiProvider).mockReturnValue({ name: "Fake", answer });
  answer.mockResolvedValue({ status: "ok", text: "NAME: Sample report", cut: false });
});

const share = (left: number) => ({ left, limit: 2, sharedUsedUp: false });
const ask = (sample = "Objectives\nProcedure") => formatFromSample({ adult: true, sample });
const turns = () => db.$count(aiRequests, eq(aiRequests.ownerId, ana.id));

test("sends only the sample's text and gives the answer, counting one turn", async () => {
  expect(await ask("  Objectives  ")).toEqual({
    answer: "NAME: Sample report",
    cut: false,
    share: share(1),
  });
  expect(answer.mock.calls[0][0]).toContain("--- START OF TEXT ---\nObjectives\n--- END OF TEXT ---");
  expect(answer.mock.calls[0][1]).toBe("medium");
  expect(await db.query.aiRequests.findMany()).toMatchObject([{ ownerId: ana.id, action: "format" }]);
  // Nothing of the user's is read or saved.
  expect(queryAsUser).not.toHaveBeenCalled();
});

test("says when the answer stopped before the end", async () => {
  answer.mockResolvedValue({ status: "ok", text: "NAME: Half", cut: true });
  expect(await ask()).toEqual({ answer: "NAME: Half", cut: true, share: share(1) });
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

test("stops at the app's total with no error, since the page says what to do", async () => {
  vi.mocked(aiSettings).mockReturnValue({ ...SETTINGS, total: 1 });
  await ask();
  expect(await ask()).toEqual({ share: { left: 0, limit: 2, sharedUsedUp: true } });
  expect(answer).toHaveBeenCalledTimes(1);
});

test.each([
  ["busy", "busy right now"],
  ["too-long", "10,000 characters"],
  ["failed", "did not answer this time"],
] as const)("a %s answer is a kind message and uses no turn", async (status, message) => {
  answer.mockResolvedValue({ status });
  expect(await ask()).toEqual({ error: expect.stringContaining(message), share: share(2) });
  expect(await turns()).toBe(0);
});

test("the AI's own limit of a day reads as used up for today", async () => {
  answer.mockResolvedValue({ status: "day-used-up" });
  expect(await ask()).toEqual({ share: { left: 0, limit: 2, sharedUsedUp: true } });
  expect(await turns()).toBe(0);
});

test.each([
  ["   ", "Paste text or pick a file first."],
  ["x".repeat(MAX_SAMPLE + 1), "10,000 characters"],
])("refuses bad input before it takes a turn", async (sample, message) => {
  expect(await ask(sample)).toEqual({ error: expect.stringContaining(message) });
  expect(answer).not.toHaveBeenCalled();
  expect(takeAiTurn).not.toHaveBeenCalled();
});

test("refuses without the yes to being 18 or older, before it takes a turn", async () => {
  expect(await formatFromSample({ adult: false, sample: "Objectives" })).toEqual({
    error: expect.stringContaining("18 or older"),
  });
  expect(answer).not.toHaveBeenCalled();
  expect(takeAiTurn).not.toHaveBeenCalled();
});

test("is off with no provider", async () => {
  vi.mocked(aiProvider).mockReturnValue(null);
  expect(await ask()).toEqual({ error: expect.stringContaining("built-in AI is off") });
  expect(takeAiTurn).not.toHaveBeenCalled();
});

test("stops when nobody is signed in", async () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
    digest: "NEXT_REDIRECT;replace;/sign-in;307;",
  });
  vi.mocked(requireUser).mockRejectedValue(redirect);
  await expect(ask()).rejects.toBe(redirect);
  expect(answer).not.toHaveBeenCalled();
});
