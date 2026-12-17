import Link from "next/link";
import { Suspense } from "react";
import { Sheets } from "@/components/sheets";
import { getProfile } from "@/lib/profile";
import { AccountLook } from "./account-look";
import { Nav, NavLinks } from "./nav";

// Wraps every signed-in page.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a
        href="#main"
        className="sr-only rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-20"
      >
        Skip to the page
      </a>
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:py-4">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 rounded-lg text-lg font-bold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <Sheets className="size-7 text-primary" />
          Andam
        </Link>
        <Suspense fallback={<NavLinks />}>
          <Nav />
        </Suspense>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-32 outline-none md:pt-8 md:pb-16"
      >
        {children}
      </main>
      <Suspense>
        <SavedLook />
      </Suspense>
    </>
  );
}

async function SavedLook() {
  const profile = await getProfile();
  return profile ? (
    <AccountLook look={{ theme: profile.theme, mode: profile.mode }} />
  ) : null;
}
