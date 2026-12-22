import { globSync } from "node:fs";
import type { CookieMethodsServer } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import manifest from "./app/manifest";
import { hasJoined } from "./db/joined";
import { fakeSupabase, googleUser } from "./lib/fake-auth";
import { createSupabase } from "./lib/supabase";
import { config, proxy } from "./proxy";

vi.mock("./lib/supabase");
vi.mock("./db/joined");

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

test("someone who joined with an invite code passes", async () => {
  vi.mocked(hasJoined).mockResolvedValue(true);
  const { auth, response } = await visit("/", googleUser("ben@example.com"));
  expect(goesTo(response)).toBeNull();
  expect(auth.signOut).not.toHaveBeenCalled();
});

test("an empty list signs out everyone who did not join with a code", async () => {
  vi.stubEnv("ALLOWED_EMAILS", "");
  const { auth, response } = await visit("/", googleUser("ana@example.com"));
  expect(auth.signOut).toHaveBeenCalledOnce();
  expect(goesTo(response)).toBe("http://localhost:3000/not-open");
});

test("public pages load without asking the Auth server", async () => {
  for (const path of [
    "/sign-in?error=1",
    "/not-open",
    "/auth/callback?code=x",
    "/privacy",
    "/manifest.webmanifest",
    "/apple-icon.png?hash",
    ...manifest().icons!.map((icon) => icon.src),
  ]) {
    const { auth, response } = await visit(path, null);
    expect(goesTo(response)).toBeNull();
    expect(auth.getUser).not.toHaveBeenCalled();
  }
});

// Reads the real files, so a page or file added later is checked too.
const posix = (path: string) => path.replaceAll("\\", "/");
const routes = globSync("**/{page.tsx,route.ts}", { cwd: "src/app" }).map(
  (file) =>
    "/" +
    posix(file)
      .split("/")
      .slice(0, -1)
      .filter((part) => !part.startsWith("("))
      .join("/"),
);
const publicFiles = globSync("**/*.*", { cwd: "public" }).map(
  (file) => `/${posix(file)}`,
);
const OPEN = [
  "/sign-in",
  "/not-open",
  "/auth/callback",
  "/privacy",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

test("every other page and file still needs sign-in", async () => {
  expect(routes).toEqual(expect.arrayContaining(["/", "/settings", "/sign-in"]));
  const paths = [...routes, ...publicFiles].filter((path) => !OPEN.includes(path));
  expect(paths.length).toBeGreaterThan(3);
  for (const path of paths) {
    const { response } = await visit(path, null);
    expect(goesTo(response), path).toBe("http://localhost:3000/sign-in");
  }
});

test("paths that only look like the public files still need sign-in", async () => {
  for (const path of [
    "/icons",
    "/icons/",
    "/icons/other.png",
    "/icons/icon-192.png/more",
    "/icons/icon-192.png%2Fmore",
    "/Icons/icon-192.png",
    "/manifest.webmanifest/more",
    "/spaces/manifest.webmanifest",
    "/manifest.json",
    "/apple-icon",
    "/sw.js",
    "/privacy/",
    "/privacy/x",
    "/Privacy",
    "/privacy.txt",
    "/settings/privacy",
  ]) {
    const { response } = await visit(path, null);
    expect(goesTo(response), path).toBe("http://localhost:3000/sign-in");
  }
});

test("the proxy skips only Next.js's own files and the favicon", () => {
  const runs = (path: string) =>
    config.matcher.some((matcher) => new RegExp(`^${matcher}$`).test(path));
  for (const path of [...routes, ...publicFiles, "/manifest.webmanifest"]) {
    expect(runs(path), path).toBe(true);
  }
  expect(runs("/_next/static/x.js")).toBe(false);
  expect(runs("/favicon.ico")).toBe(false);
});
