import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { checkAccess } from "./access";
import { fakeSupabase, googleUser } from "./fake-auth";

beforeEach(() => vi.stubEnv("ALLOWED_EMAILS", "ana@example.com"));
afterEach(() => vi.unstubAllEnvs());

const check = (user: object | null) => checkAccess(fakeSupabase(user).client);

test("lets in a listed email that Google verified", async () => {
  expect(await check(googleUser("Ana@Example.com"))).toEqual({
    status: "allowed",
    user: { id: "user-1", email: "Ana@Example.com" },
  });
});

test("no user means signed out", async () => {
  expect(await check(null)).toEqual({ status: "signed-out" });
});

test("refuses an email outside the list", async () => {
  expect(await check(googleUser("ben@example.com"))).toEqual({
    status: "refused",
  });
});

test.each([undefined, "", " , "])("list %j refuses everyone", async (list) => {
  vi.stubEnv("ALLOWED_EMAILS", list);
  expect(await check(googleUser("ana@example.com"))).toEqual({
    status: "refused",
  });
});

test("refuses a listed email that Google did not verify", async () => {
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
