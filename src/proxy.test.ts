import type { CookieMethodsServer } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeSupabase, googleUser } from "./lib/fake-auth";
import { createSupabase } from "./lib/supabase";
import { proxy } from "./proxy";

vi.mock("./lib/supabase");

beforeEach(() => vi.stubEnv("ALLOWED_EMAILS", "ana@example.com"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

// Like the real client, the fake saves a refreshed session, then clears it on sign-out.
async function visit(path: string, user: object | null) {
  const { auth, client } = fakeSupabase(user);
  vi.mocked(createSupabase).mockImplementation((methods) => {
    const { setAll } = methods as Required<CookieMethodsServer>;
    const save = (value: string, maxAge: number) =>
      setAll([{ name: "sb-session", value, options: { maxAge } }], {
        "cache-control": "no-store",
      });
    auth.getUser.mockImplementation(async () => {
      save("refreshed", 100);
      return { data: { user }, error: null };
    });
    auth.signOut.mockImplementation(async () => {
      save("", 0);
      return { error: null };
    });
    return client as ReturnType<typeof createSupabase>;
  });
  const request = new NextRequest(`http://localhost:3000${path}`, {
    headers: { cookie: "sb-session=old" },
  });
  const response = await proxy(request);
  return { auth, request, response };
}

const goesTo = (response: Response) => response.headers.get("location");

test("an allowed user passes, with the refreshed session saved", async () => {
  const { request, response } = await visit("/", googleUser("ana@example.com"));
  expect(goesTo(response)).toBeNull();
  expect(response.headers.get("x-middleware-next")).toBe("1");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.cookies.get("sb-session")?.value).toBe("refreshed");
  expect(request.cookies.get("sb-session")?.value).toBe("refreshed");
});

test("a signed-out visitor goes to the sign-in page from any path", async () => {
  for (const path of ["/", "/made-up", "/sign-in/more"]) {
    const { response } = await visit(path, null);
    expect(goesTo(response)).toBe("http://localhost:3000/sign-in");
  }
});

test("an email outside the list is signed out and sees the not open page", async () => {
  const { auth, response } = await visit("/", googleUser("ben@example.com"));
  expect(auth.signOut).toHaveBeenCalledOnce();
  expect(goesTo(response)).toBe("http://localhost:3000/not-open");
  expect(response.cookies.get("sb-session")).toMatchObject({
    value: "",
    maxAge: 0,
  });
});

test("an empty list signs everyone out", async () => {
  vi.stubEnv("ALLOWED_EMAILS", "");
  const { auth, response } = await visit("/", googleUser("ana@example.com"));
  expect(auth.signOut).toHaveBeenCalledOnce();
  expect(goesTo(response)).toBe("http://localhost:3000/not-open");
});

test("public pages load without asking the Auth server", async () => {
  for (const path of ["/sign-in?error=1", "/not-open", "/auth/callback?code=x"]) {
    const { auth, response } = await visit(path, null);
    expect(goesTo(response)).toBeNull();
    expect(auth.getUser).not.toHaveBeenCalled();
  }
});
