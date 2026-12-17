import type { SupabaseClient } from "@supabase/supabase-js";
import { vi } from "vitest";

// Test helper: a Supabase client whose Auth server answers with this user.
export function fakeSupabase(user: object | null) {
  const auth = {
    getUser: vi.fn(async () => ({ data: { user }, error: null })),
    signOut: vi.fn(async () => ({ error: null })),
    exchangeCodeForSession: vi.fn(async () => ({
      error: null as Error | null,
    })),
  };
  return { auth, client: { auth } as unknown as SupabaseClient };
}

export const googleUser = (email: string, verified = true) => ({
  id: "user-1",
  email,
  identities: [
    { provider: "google", identity_data: { email, email_verified: verified } },
  ],
});
