import { eq } from "drizzle-orm";
import { prerender } from "react-dom/static";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { aiShare, queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { templates } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { aiSettings } from "@/lib/ai";
import { requireUser } from "@/lib/session";
import FillPage from "./page";

// The real page on a real (in-memory) database, with the session and the count faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("@/lib/ai");
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("./actions", () => ({ writeWithAi: vi.fn() }));
vi.mock("../../../tour", () => ({ Tour: () => null }));

let db: Db;
let close: () => Promise<void>;
let templateId: string;
const log = vi.spyOn(console, "error").mockImplementation(() => {});

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(async () => {
  vi.clearAllMocks();
  const ana = await addUser(db, "ana@example.com");
  [{ id: templateId }] = await db
    .insert(templates)
    .values({
      ownerId: ana.id,
      name: "Quiz",
      kind: "quiz",
      sections: [{ title: "Test items", instructions: "Write the items." }],
      rules: [],
    })
    .returning();
  vi.mocked(requireUser).mockResolvedValue(ana);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, ana.id, query));
  vi.mocked(aiSettings).mockReturnValue({ enabled: true, limit: 20, total: 100, timeZone: "Asia/Manila" });
  vi.mocked(aiShare).mockResolvedValue({ left: 7, limit: 10, sharedUsedUp: false });
});

// The whole page as HTML, and the errors that reached it.
async function open() {
  const errors: unknown[] = [];
  const { prelude } = await prerender(
    <FillPage params={Promise.resolve({ templateId })} searchParams={Promise.resolve({})} />,
    { onError: (error) => void errors.push(error) },
  );
  return { html: await new Response(prelude).text(), errors };
}

test("shows what is left of today's AI help", async () => {
  const { html, errors } = await open();
  expect(errors).toEqual([]);
  expect(html).toContain("7 of 10 AI answers left today.");
});

test("still opens with Check and send, and no AI help, when the count fails", async () => {
  vi.mocked(aiShare).mockRejectedValue(new Error("count failed"));
  const { html, errors } = await open();
  expect(errors).toEqual([]);
  expect(html).toContain("Check and send");
  expect(html).not.toContain("Write it here");
  expect(log).toHaveBeenCalledWith("AI help could not count today's turns.", expect.anything());
});

test("a redirect to sign-in from the count is not hidden", async () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
    digest: "NEXT_REDIRECT;replace;/sign-in;307;",
  });
  vi.mocked(aiShare).mockRejectedValue(redirect);
  expect((await open()).errors).toEqual([redirect]);
  expect(log).not.toHaveBeenCalled();
});

test("an error from the user's own rows still shows as an error", async () => {
  const failure = new Error("rows failed");
  vi.mocked(queryAsUser).mockRejectedValue(failure);
  expect((await open()).errors).toEqual([failure]);
});

test("a starter format says so, also once it is edited, and others do not", async () => {
  const note = /Check it against your instructor/;
  expect((await open()).html).not.toMatch(note);
  await db
    .update(templates)
    .set({ kind: "plates-list", name: "My plates" })
    .where(eq(templates.id, templateId));
  expect((await open()).html).toMatch(note);
});
