import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { joinOpenly, joinWithCode, prepareAccount, queryAsUser } from "@/db";
import { hasJoined } from "@/db/joined";
import { fakeSupabase, googleUser } from "@/lib/fake-auth";
import { createSessionClient } from "@/lib/session";
import { GET } from "./route";

vi.mock("@/db");
vi.mock("@/db/joined");
vi.mock("@/lib/session");

const setCookie = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ cookies: async () => ({ set: setCookie }) }));

beforeEach(() => {
  vi.stubEnv("ALLOWED_EMAILS", "ana@example.com");
  vi.mocked(hasJoined).mockResolvedValue(false);
  vi.mocked(prepareAccount).mockResolvedValue({ needsCourse: false });
});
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
async function callback(query: string, invite?: string): Promise<string> {
  const request = new NextRequest(`http://localhost:3000/auth/callback${query}`, {
    headers: invite ? { cookie: `andam-invite=${invite}` } : {},
  });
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

test("an account with no course yet picks one first", async () => {
  useUser(googleUser("ana@example.com"));
  vi.mocked(prepareAccount).mockResolvedValue({ needsCourse: true });
  expect(await callback("?code=abc")).toBe("/course");
});

test("a working invite code lets in an email off the list, and is used up", async () => {
  const auth = useUser(googleUser("ben@example.com"));
  vi.mocked(joinWithCode).mockImplementation(async () => {
    vi.mocked(hasJoined).mockResolvedValue(true);
    return true;
  });
  expect(await callback("?code=abc", "ABCDE-FGHJK")).toBe("/");
  const user = { id: "user-1", email: "ben@example.com" };
  expect(joinWithCode).toHaveBeenCalledWith(user, "ABCDE-FGHJK");
  expect(prepareAccount).toHaveBeenCalledWith(user);
  expect(auth.signOut).not.toHaveBeenCalled();
  expect(setCookie).toHaveBeenCalledWith(
    "andam-invite",
    "",
    expect.objectContaining({ path: "/auth/callback", maxAge: 0 }),
  );
});

test("a wrong or full invite code is refused and signed out", async () => {
  const auth = useUser(googleUser("ben@example.com"));
  vi.mocked(joinWithCode).mockResolvedValue(false);
  expect(await callback("?code=abc", "WRONG")).toBe("/not-open?invite=1");
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(prepareAccount).not.toHaveBeenCalled();
});

test.each([
  ["who is already let in", googleUser("ana@example.com"), "/"],
  ["whose email Google did not verify", googleUser("ben@example.com", false), "/not-open?invite=1"],
])("an invite code takes no seat for someone %s", async (_case, user, path) => {
  useUser(user);
  expect(await callback("?code=abc", "ABCDE-FGHJK")).toBe(path);
  expect(joinWithCode).not.toHaveBeenCalled();
});

test.each(["", "0", "-5", "many", "1.5"])("open sign-up is off with OPEN_PLACES=%s", async (value) => {
  vi.stubEnv("OPEN_PLACES", value);
  useUser(googleUser("ben@example.com"));
  expect(await callback("?code=abc")).toBe("/not-open");
  expect(joinOpenly).not.toHaveBeenCalled();
});

test("open sign-up lets someone in while a place is free", async () => {
  vi.stubEnv("OPEN_PLACES", "5");
  const auth = useUser(googleUser("ben@example.com"));
  vi.mocked(joinOpenly).mockImplementation(async () => {
    vi.mocked(hasJoined).mockResolvedValue(true);
    return true;
  });
  expect(await callback("?code=abc")).toBe("/");
  expect(prepareAccount).toHaveBeenCalledWith({ id: "user-1", email: "ben@example.com" });
  expect(auth.signOut).not.toHaveBeenCalled();
});

test("with every place taken, someone new is in line and signed out", async () => {
  vi.stubEnv("OPEN_PLACES", "5");
  const auth = useUser(googleUser("ben@example.com"));
  vi.mocked(joinOpenly).mockResolvedValue(false);
  expect(await callback("?code=abc")).toBe("/not-open?waiting=1");
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(prepareAccount).not.toHaveBeenCalled();
});

test("open sign-up takes no place for a wrong code or an unverified email", async () => {
  vi.stubEnv("OPEN_PLACES", "5");
  vi.mocked(joinWithCode).mockResolvedValue(false);
  useUser(googleUser("ben@example.com"));
  expect(await callback("?code=abc", "WRONG")).toBe("/not-open?invite=1");
  useUser(googleUser("ben@example.com", false));
  expect(await callback("?code=abc")).toBe("/not-open");
  expect(joinOpenly).not.toHaveBeenCalled();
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
