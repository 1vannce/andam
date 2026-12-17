import { Suspense } from "react";
import { getProfile } from "@/lib/profile";
import { AccountLook } from "./account-look";

// Wraps every signed-in page.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Suspense>
        <SavedLook />
      </Suspense>
      {children}
    </main>
  );
}

async function SavedLook() {
  const profile = await getProfile();
  return profile ? (
    <AccountLook look={{ theme: profile.theme, mode: profile.mode }} />
  ) : null;
}
