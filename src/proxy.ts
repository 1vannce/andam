import { NextResponse, type NextRequest } from "next/server";
import { checkAccess } from "./lib/access";
import { createSupabase } from "./lib/supabase";

// Everything else needs an allowed, signed-in user, including pages added later.
const PUBLIC_PATHS = [
  "/sign-in",
  "/not-open",
  "/auth/callback",
  // Read before signing in, and by Google. It holds no user data.
  "/privacy",
  // Fetched by the browser, with no session, to install the app. They hold no user data.
  "/manifest.webmanifest",
  "/apple-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

// Checks who may come in on every request, and saves refreshed or cleared session
// cookies, which a page cannot do.
export async function proxy(request: NextRequest) {
  if (PUBLIC_PATHS.includes(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const cookies = new Map<string, Parameters<typeof setCookie>[1]>();
  const headers = new Headers();
  const supabase = createSupabase({
    getAll: () => request.cookies.getAll(),
    setAll: (changed, extraHeaders) => {
      for (const cookie of changed) {
        request.cookies.set(cookie.name, cookie.value);
        cookies.set(cookie.name, cookie);
      }
      for (const [name, value] of Object.entries(extraHeaders)) {
        headers.set(name, value);
      }
    },
  });
  const finish = (response: NextResponse) => {
    cookies.forEach((cookie) => setCookie(response, cookie));
    headers.forEach((value, name) => response.headers.set(name, value));
    return response;
  };
  const sendTo = (path: string) =>
    finish(NextResponse.redirect(new URL(path, request.url), 303));

  const access = await checkAccess(supabase);
  if (access.status === "signed-out") return sendTo("/sign-in");
  if (access.status === "refused") {
    await supabase.auth.signOut({ scope: "local" });
    return sendTo("/not-open");
  }
  return finish(NextResponse.next({ request }));
}

function setCookie(
  response: NextResponse,
  cookie: {
    name: string;
    value: string;
    options: Parameters<NextResponse["cookies"]["set"]>[2];
  },
) {
  response.cookies.set(cookie.name, cookie.value, cookie.options);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico$).*)"],
};
