import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { joinOpenly, joinWithCode, prepareAccount } from "@/db";
import { describeError } from "@/db/describe-error";
import { openPlacesFrom } from "@/db/open-places";
import { checkAccess } from "@/lib/access";
import { INVITE_COOKIE, INVITE_COOKIE_OPTIONS } from "@/lib/invite-cookie";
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
  const invite = request.cookies.get(INVITE_COOKIE)?.value;
  if (invite) {
    // One try for each time it is typed.
    (await cookies()).set(INVITE_COOKIE, "", { ...INVITE_COOKIE_OPTIONS, maxAge: 0 });
  }
  redirect(await finishSignIn(request.nextUrl.searchParams.get("code"), invite));
}

// Returns where to go next. Anyone who may not stay is signed out first.
async function finishSignIn(code: string | null, invite?: string): Promise<string> {
  if (!code) return FAILED;

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return FAILED;

  let needsCourse: boolean;
  try {
    let access = await checkAccess(supabase);
    if (access.status === "refused" && access.user && invite) {
      // `checkAccess` still decides. The code only gives it a reason to say yes.
      if (await joinWithCode(access.user, invite)) access = await checkAccess(supabase);
    }
    // Open sign-up, only when it is on. A wrong code says so instead of taking a place.
    let inLine = false;
    const open = openPlacesFrom(process.env.OPEN_PLACES) > 0;
    if (access.status === "refused" && access.user && !invite && open) {
      if (await joinOpenly(access.user)) access = await checkAccess(supabase);
      else inLine = true;
    }
    if (access.status !== "allowed") {
      await supabase.auth.signOut({ scope: "local" });
      if (access.status === "signed-out") return FAILED;
      if (inLine) return "/not-open?waiting=1";
      return invite ? "/not-open?invite=1" : "/not-open";
    }
    ({ needsCourse } = await prepareAccount(access.user));
  } catch (error) {
    // Sign out, so the next try runs this again instead of opening an empty account.
    console.error("Account setup failed.", describeError(error));
    await supabase.auth.signOut({ scope: "local" });
    return FAILED;
  }
  await rememberLook();
  return needsCourse ? "/course" : "/";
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
