import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { prepareAccount } from "@/db";
import { describeError } from "@/db/describe-error";
import { checkAccess } from "@/lib/access";
import {
  LANGUAGE_COOKIE,
  LANGUAGE_COOKIE_MAX_AGE,
  TOUCHES_COOKIE,
} from "@/lib/language";
import { LOOK_COOKIE, LOOK_COOKIE_MAX_AGE, lookValue } from "@/lib/look";
import { getProfile } from "@/lib/profile";
import { createSessionClient } from "@/lib/session";

const FAILED = "/sign-in?error=1";

export async function GET(request: NextRequest) {
  redirect(await finishSignIn(request.nextUrl.searchParams.get("code")));
}

// Returns where to go next. Anyone who may not stay is signed out first.
async function finishSignIn(code: string | null): Promise<string> {
  if (!code) return FAILED;

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return FAILED;

  const access = await checkAccess(supabase);
  if (access.status !== "allowed") {
    await supabase.auth.signOut({ scope: "local" });
    return access.status === "refused" ? "/not-open" : FAILED;
  }

  try {
    await prepareAccount(access.user);
  } catch (error) {
    // Sign out, so the next try runs this again instead of opening an empty account.
    console.error("Account setup failed.", describeError(error));
    await supabase.auth.signOut({ scope: "local" });
    return FAILED;
  }
  await rememberLook();
  return "/";
}

// Gives this device the account's look, language and Bisaya touches, so the first
// page already has them.
async function rememberLook() {
  try {
    const profile = await getProfile();
    if (!profile) return;
    (await cookies()).set(LOOK_COOKIE, lookValue(profile), {
      path: "/",
      maxAge: LOOK_COOKIE_MAX_AGE,
      sameSite: "lax",
    });
    (await cookies()).set(LANGUAGE_COOKIE, profile.language, {
      path: "/",
      maxAge: LANGUAGE_COOKIE_MAX_AGE,
      sameSite: "lax",
    });
    (await cookies()).set(TOUCHES_COOKIE, profile.bisayaTouches ? "on" : "off", {
      path: "/",
      maxAge: LANGUAGE_COOKIE_MAX_AGE,
      sameSite: "lax",
    });
  } catch (error) {
    // Not worth a failed sign-in: the first page sets the look again.
    console.error("The theme and language were not read.", describeError(error));
  }
}
