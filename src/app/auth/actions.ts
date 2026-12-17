"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/session";

export async function signIn() {
  const origin = (await headers()).get("origin");
  if (!origin) redirect("/sign-in?error=1");

  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      // Supabase only accepts addresses on its own redirect list.
      redirectTo: `${origin}/auth/callback`,
      // Always ask which account, so a refused one is not picked again.
      queryParams: { prompt: "select_account" },
    },
  });
  redirect(error ? "/sign-in?error=1" : data.url);
}

// The caller then loads the sign-in page. See src/components/sign-out-button.tsx.
export async function signOut() {
  const supabase = await createSessionClient();
  // "local" clears this device's cookies even if Supabase cannot be reached.
  await supabase.auth.signOut({ scope: "local" });
}
