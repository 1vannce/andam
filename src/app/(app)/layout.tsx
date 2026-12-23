import { GearSixIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Suspense } from "react";
import { FormMessages } from "@/components/form-messages";
import { Say } from "@/components/say";
import { Sheets } from "@/components/sheets";
import { buttonVariants } from "@/components/ui/button";
import { getProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { AccountLook } from "./account-look";
import { Nav, NavLinks } from "./nav";

// Wraps every signed-in page.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <a
        href="#main"
        className="sr-only rounded-lg bg-accent text-accent-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-20 focus:px-4 focus:py-3"
      >
        <Say k="app.skip" />
      </a>
      {/* A top bar on a phone, a side menu from 768 px. */}
      <header className="flex w-full items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:sticky md:top-0 md:h-dvh md:w-24 md:shrink-0 md:flex-col md:justify-start md:gap-6 md:overflow-y-auto md:border-r md:border-border md:bg-card md:px-2 md:py-4 xl:w-56 xl:items-stretch xl:px-4">
        <Link
          href="/"
          className="flex min-h-12 items-center gap-2 rounded-lg text-xl font-bold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring md:flex-col md:gap-1 md:px-2 md:text-base xl:flex-row xl:gap-2 xl:px-3 xl:text-xl"
        >
          <Sheets className="size-7 text-primary" />
          Andam
        </Link>
        {/* On a phone, the only way to Settings. The side menu has its own. */}
        <Link
          href="/settings"
          className={cn(buttonVariants({ variant: "gray" }), "size-12 p-0 md:hidden")}
        >
          <GearSixIcon aria-hidden className="size-6" />
          <span className="sr-only">
            <Say k="nav.settings" />
          </span>
        </Link>
        <Suspense fallback={<NavLinks />}>
          <Nav />
        </Suspense>
      </header>
      <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
        <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-32 md:px-8 md:pt-8 md:pb-12 lg:max-w-7xl">
          {children}
        </div>
      </main>
      <FormMessages />
      <Suspense>
        <SavedLook />
      </Suspense>
    </div>
  );
}

async function SavedLook() {
  const profile = await getProfile();
  return profile ? (
    <AccountLook
      look={{ theme: profile.theme, mode: profile.mode }}
      language={profile.language}
      bisayaTouches={profile.bisayaTouches}
    />
  ) : null;
}
