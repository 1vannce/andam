import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { prepareAccount, queryAsUser } from "@/db";
import { fakeSupabase, googleUser } from "@/lib/fake-auth";
import { createSessionClient } from "@/lib/session";
import { GET } from "./route";

vi.mock("@/db");
vi.mock("@/lib/session");

const setCookie = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ cookies: async () => ({ set: setCookie }) }));

beforeEach(() => vi.stubEnv("ALLOWED_EMAILS", "ana@example.com"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const useUser = (user: object | null) => {
  const { auth, client } = fakeSupabase(user);
  vi.mocked(createSessionClient).mockResolvedValue(client as never);
  return auth;
};

// Next.js signals a redirect by throwing an error that holds the address.
async function callback(query: string): Promise<string> {
  const request = new NextRequest(`http://localhost:3000/auth/callback${query}`);
  const error = await GET(request).then(
    () => undefined,
    (thrown: { digest?: string }) => thrown,
  );
  return error?.digest?.split(";")[2] ?? "no redirect";
}

test("an allowed user gets their account set up and goes home", async () => {
  const auth = useUser(googleUser("ana@example.com"));
  expect(await callback("?code=abc")).toBe("/");
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("abc");
  expect(prepareAccount).toHaveBeenCalledWith({
    id: "user-1",
    email: "ana@example.com",
  });
  expect(auth.signOut).not.toHaveBeenCalled();
});

test.each([
  ["outside the list", "ana@example.com", "ben@example.com"],
  ["when the list is empty", "", "ana@example.com"],
])("refuses an email %s and signs it out", async (_case, list, email) => {
  vi.stubEnv("ALLOWED_EMAILS", list);
  const auth = useUser(googleUser(email));
  expect(await callback("?code=abc")).toBe("/not-open");
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(prepareAccount).not.toHaveBeenCalled();
});

test("a missing or bad code goes back to the sign-in page", async () => {
  const auth = useUser(googleUser("ana@example.com"));
  expect(await callback("?error=access_denied")).toBe("/sign-in?error=1");
  auth.exchangeCodeForSession.mockResolvedValue({ error: new Error("bad") });
  expect(await callback("?code=bad")).toBe("/sign-in?error=1");
  expect(prepareAccount).not.toHaveBeenCalled();
});

test("a failed account setup signs out so the next try repeats it", async () => {
  const auth = useUser(googleUser("ana@example.com"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(prepareAccount).mockRejectedValue(
    Object.assign(new Error("secret@example.com"), { code: "08006" }),
  );
  expect(await callback("?code=abc")).toBe("/sign-in?error=1");
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(log).toHaveBeenCalledWith("Account setup failed.", "Error code 08006");
});

test("sign-in gives the device the account's theme", async () => {
  useUser(googleUser("ana@example.com"));
  vi.mocked(queryAsUser).mockResolvedValue({ theme: "pink", mode: "dark" });
  expect(await callback("?code=abc")).toBe("/");
  expect(setCookie).toHaveBeenCalledWith(
    "andam-look",
    "pink.dark",
    expect.objectContaining({ path: "/", sameSite: "lax" }),
  );
});

test("a theme that cannot be read does not stop the sign-in", async () => {
  useUser(googleUser("ana@example.com"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(queryAsUser).mockRejectedValue(new Error("no database"));
  expect(await callback("?code=abc")).toBe("/");
  expect(setCookie).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledOnce();
});
