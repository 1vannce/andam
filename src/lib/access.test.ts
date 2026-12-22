import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { hasJoined } from "../db/joined";
import { checkAccess } from "./access";
import { fakeSupabase, googleUser } from "./fake-auth";

vi.mock("../db/joined");

beforeEach(() => {
  vi.stubEnv("ALLOWED_EMAILS", "ana@example.com");
  vi.mocked(hasJoined).mockResolvedValue(false);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

const refused = (email: string) => ({ status: "refused", user: { id: "user-1", email } });

const check = (user: object | null) => checkAccess(fakeSupabase(user).client);

test("lets in a listed email that Google verified", async () => {
  expect(await check(googleUser("Ana@Example.com"))).toEqual({
    status: "allowed",
    user: { id: "user-1", email: "Ana@Example.com" },
  });
  // The list is enough, so it does not ask the database.
  expect(hasJoined).not.toHaveBeenCalled();
});

test("lets in an email off the list that joined with an invite code", async () => {
  vi.mocked(hasJoined).mockResolvedValue(true);
  expect(await check(googleUser("ben@example.com"))).toEqual({
    status: "allowed",
    user: { id: "user-1", email: "ben@example.com" },
  });
  expect(hasJoined).toHaveBeenCalledWith("user-1");
});

test("does not let anyone in when the database cannot say who joined", async () => {
  vi.mocked(hasJoined).mockRejectedValue(new Error("no database"));
  await expect(check(googleUser("ben@example.com"))).rejects.toThrow("no database");
});

test("no user means signed out", async () => {
  expect(await check(null)).toEqual({ status: "signed-out" });
});

test("refuses an email outside the list", async () => {
  expect(await check(googleUser("ben@example.com"))).toEqual(refused("ben@example.com"));
});

test.each([undefined, "", " , "])("list %j refuses everyone", async (list) => {
  vi.stubEnv("ALLOWED_EMAILS", list);
  expect(await check(googleUser("ana@example.com"))).toEqual(refused("ana@example.com"));
});

test("refuses a listed email that Google did not verify, even with an invite", async () => {
  vi.mocked(hasJoined).mockResolvedValue(true);
  for (const user of [
    googleUser("ana@example.com", false),
    { id: "user-1", email: "ana@example.com" },
    {
      id: "user-1",
      email: "ana@example.com",
      user_metadata: { email: "ana@example.com", email_verified: true },
      identities: [
        {
          provider: "email",
          identity_data: { email: "ana@example.com", email_verified: true },
        },
      ],
    },
  ]) {
    expect(await check(user)).toEqual({ status: "refused" });
  }
});
