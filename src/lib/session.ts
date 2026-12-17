import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { checkAccess, type AllowedUser } from "./access";
import { createSupabase } from "./supabase";

export async function createSessionClient() {
  const store = await cookies();
  // Supabase reads the clock, which must not happen while Next.js prepares a prefetch.
  await io();
  return createSupabase({
    getAll: () => store.getAll(),
    setAll: (changed) => {
      try {
        changed.forEach(({ name, value, options }) =>
          store.set(name, value, options),
        );
      } catch {
        // Pages cannot write cookies. src/proxy.ts already saved the refreshed session.
      }
    },
  });
}

// Use this in every protected page and action. src/proxy.ts checks too, but a
// page must not depend on it. `cache` limits it to one check per request.
export const requireUser = cache(async (): Promise<AllowedUser> => {
  const access = await checkAccess(await createSessionClient());
  if (access.status === "signed-out") redirect("/sign-in");
  if (access.status === "refused") redirect("/not-open");
  return access.user;
});
