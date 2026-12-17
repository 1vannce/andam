import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { prepareAccount } from "@/db";
import { describeError } from "@/db/describe-error";
import { checkAccess } from "@/lib/access";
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
  return "/";
}
