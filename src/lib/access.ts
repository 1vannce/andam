import type { SupabaseClient, User } from "@supabase/supabase-js";
import { isAllowedEmail } from "./allowlist";

export type AllowedUser = { id: string; email: string };

export type Access =
  | { status: "signed-out" }
  | { status: "refused" }
  | { status: "allowed"; user: AllowedUser };

// Emails that Google itself verified. `user.email` and `user_metadata` are not enough:
// another sign-in method could set the first, and the user can edit the second.
function googleEmails(user: User): string[] {
  return (user.identities ?? [])
    .filter(
      (identity) =>
        identity.provider === "google" &&
        identity.identity_data?.email_verified === true,
    )
    .map((identity) => identity.identity_data?.email)
    .filter((email) => typeof email === "string");
}

// The only place that decides who gets in. Asks the Auth server on every call,
// so a removed user or an ended session stops working at once.
export async function checkAccess(supabase: SupabaseClient): Promise<Access> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "signed-out" };

  const email = googleEmails(user).find((candidate) =>
    isAllowedEmail(candidate, process.env.ALLOWED_EMAILS),
  );
  if (!email) return { status: "refused" };
  return { status: "allowed", user: { id: user.id, email } };
}
