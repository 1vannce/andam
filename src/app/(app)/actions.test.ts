import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { profiles, spaces } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { requireUser } from "@/lib/session";
import * as settingsActions from "./settings/actions";
import * as spaceActions from "./spaces/actions";

const { saveLook } = settingsActions;
const { addSpace, archiveSpace, renameSpace } = spaceActions;

// The real actions on a real (in-memory) database, with only the session faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("next/cache");

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
let ben: { id: string; email: string };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.clearAllMocks();
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  signInAs(ana);
});

function signInAs(user: { id: string; email: string }) {
  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(queryAsUser).mockImplementation((query) =>
    asUser(db, user.id, query),
  );
}

// Next.js stops a page or an action by throwing.
const REDIRECT = Object.assign(new Error("NEXT_REDIRECT"), {
  digest: "NEXT_REDIRECT;replace;/sign-in;307;",
});

const GONE = { error: expect.stringContaining("no longer here") };
const REFUSED = { error: expect.any(String) };

test("every action stops when nobody is signed in, before it reads the input", async () => {
  vi.mocked(requireUser).mockRejectedValue(REDIRECT);
  const actions = { ...settingsActions, ...spaceActions };
  for (const action of Object.values(actions)) {
    await expect(action({} as never)).rejects.toBe(REDIRECT);
  }
  expect(queryAsUser).not.toHaveBeenCalled();
});

test("a session that ends halfway still leads to the sign-in page", async () => {
  vi.mocked(queryAsUser).mockRejectedValue(REDIRECT);
  await expect(saveLook({ theme: "pink", mode: "dark" })).rejects.toBe(REDIRECT);
});

test("a database error is reported without its private details", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(queryAsUser).mockRejectedValue(
    Object.assign(new Error("secret"), { code: "08006" }),
  );
  expect(await saveLook({ theme: "pink", mode: "dark" })).toEqual({
    error: "Not saved. Please try again.",
  });
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  expect(refresh).not.toHaveBeenCalled();
  log.mockRestore();
});

describe("theme", () => {
  const lookOf = async (user: { id: string }) => {
    const [row] = await db
      .select({ theme: profiles.theme, mode: profiles.mode })
      .from(profiles)
      .where(eq(profiles.ownerId, user.id));
    return row;
  };

  test("is saved to the user's own profile only", async () => {
    expect(await saveLook({ theme: "pink", mode: "dark" })).toEqual({});
    expect(await lookOf(ana)).toEqual({ theme: "pink", mode: "dark" });
    expect(await lookOf(ben)).toEqual({ theme: "black-and-white", mode: "system" });
  });

  test("must be one of the known ones", async () => {
    expect(await saveLook({ theme: "red", mode: "dark" } as never)).toEqual(REFUSED);
    expect((await lookOf(ana)).theme).toBe("black-and-white");
  });
});

describe("Spaces", () => {
  const spacesOf = (user: { id: string }) =>
    db.select().from(spaces).where(eq(spaces.ownerId, user.id));
  const addFor = async (user: { id: string }, name: string) => {
    const [row] = await db
      .insert(spaces)
      .values({ ownerId: user.id, name })
      .returning();
    return row;
  };

  test("a user can add, rename, archive and restore one", async () => {
    expect(await addSpace({ name: "  Biology " })).toEqual({});
    const [{ id }] = await spacesOf(ana);
    expect(await renameSpace({ id, name: "Botany" })).toEqual({});
    expect(await archiveSpace({ id, archived: true })).toEqual({});
    expect(await spacesOf(ana)).toMatchObject([
      { name: "Botany", archivedAt: expect.any(Date) },
    ]);
    expect(await archiveSpace({ id, archived: false })).toEqual({});
    expect(await spacesOf(ana)).toMatchObject([{ name: "Botany", archivedAt: null }]);
    expect(refresh).toHaveBeenCalledTimes(4);
  });

  test.each(["", "   ", "x".repeat(81)])("the name %j is refused", async (name) => {
    const { id } = await addFor(ana, "Biology");
    expect(await addSpace({ name })).toEqual(REFUSED);
    expect(await renameSpace({ id, name })).toEqual(REFUSED);
    expect(await spacesOf(ana)).toMatchObject([{ name: "Biology" }]);
  });

  test("another user's Space cannot be renamed or archived", async () => {
    const { id } = await addFor(ben, "Ben's");
    expect(await renameSpace({ id, name: "Mine" })).toEqual(GONE);
    expect(await archiveSpace({ id, archived: true })).toEqual(GONE);
    expect(await spacesOf(ben)).toMatchObject([{ name: "Ben's", archivedAt: null }]);
  });

  test("an owner sent from the browser is ignored", async () => {
    await addSpace({ name: "Biology", ownerId: ben.id } as never);
    expect(await spacesOf(ana)).toHaveLength(1);
    expect(await spacesOf(ben)).toHaveLength(0);
  });

  test("an ID that is not an ID is refused", async () => {
    expect(await renameSpace({ id: "1 or 1=1", name: "x" })).toEqual(REFUSED);
  });
});
