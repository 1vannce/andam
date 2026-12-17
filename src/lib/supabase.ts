import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";

// Make a new client for each request. Never share one between users.
export function createSupabase(cookies: CookieMethodsServer) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase keys are not set. See .env.example.");
  }
  return createServerClient(url, key, { cookies });
}
