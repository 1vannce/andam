import type { SupabaseClient, User } from "@supabase/supabase-js";
import { hasJoined } from "../db/joined";
import { isAllowedEmail } from "./allowlist";

export type AllowedUser = { id: string; email: string };

export type Access =
  | { status: "signed-out" }
  // `user` is there when Google verified an email, so an invite code could let them in.
  | { status: "refused"; user?: AllowedUser }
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

// The only place that decides who gets in: a listed email, or someone who joined with an
// invite code or has an open place. Asks the Auth server on every call, and the database for someone off the
// list, so a removed user or an ended session stops working at once.
export async function checkAccess(supabase: SupabaseClient): Promise<Access> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "signed-out" };

  const emails = googleEmails(user);
  const listed = emails.find((candidate) =>
    isAllowedEmail(candidate, process.env.ALLOWED_EMAILS),
  );
  if (listed) return { status: "allowed", user: { id: user.id, email: listed } };

  if (emails.length === 0) return { status: "refused" };
  const verified = { id: user.id, email: emails[0] };
  return { status: (await hasJoined(user.id)) ? "allowed" : "refused", user: verified };
}
