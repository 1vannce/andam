import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signIn } from "@/app/auth/actions";
import { Sheets } from "@/components/sheets";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SignInButton } from "./sign-in-button";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main
      lang="en"
      className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-between gap-12 px-4 py-12 sm:justify-center"
    >
      <div className="my-auto space-y-8 sm:my-0">
        <Sheets animate className="size-28 text-primary sm:size-36" />
        <div className="space-y-3">
          <h1 className="text-6xl font-extrabold tracking-tighter">
            Andam
          </h1>
          <p className="max-w-sm text-xl text-balance text-muted-foreground">
            Bisaya for ready. Keep the format of a task once, then copy it into any
            AI chat.
          </p>
        </div>
      </div>
      <div className="space-y-4">
        <Suspense>
          <SignInError searchParams={searchParams} />
          <Deleted searchParams={searchParams} />
        </Suspense>
        <form action={signIn} className="space-y-4">
          <SignInButton />
          {/* Only for a first sign-in, so it stays out of the way after that. */}
          <details className="group space-y-2">
            <summary className="flex min-h-12 w-fit cursor-pointer items-center gap-2 rounded-lg font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
              I have an invite code
              <CaretDownIcon aria-hidden className="size-5 group-open:rotate-180" />
            </summary>
            <div className="max-w-sm space-y-2">
              <label htmlFor="invite-code" className="block font-semibold">
                Invite code
              </label>
              <Input
                id="invite-code"
                name="code"
                maxLength={40}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-describedby="invite-code-note"
                className="bg-card"
              />
              <p id="invite-code-note" className="text-sm text-muted-foreground">
                Type it here, then continue with Google. You need it only the first time.
              </p>
            </div>
          </details>
        </form>
        <Link
          href="/privacy"
          className={cn(buttonVariants({ variant: "gray" }))}
        >
          Privacy: what Andam keeps
        </Link>
      </div>
    </main>
  );
}

async function SignInError({
  searchParams,
}: Pick<PageProps<"/sign-in">, "searchParams">) {
  if (!(await searchParams).error) return null;
  return (
    <p role="alert" className="font-semibold text-destructive">
      Sign-in did not finish. Please try again.
    </p>
  );
}

async function Deleted({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  if (!(await searchParams).deleted) return null;
  return (
    <p role="status" className="font-semibold">
      Your account is deleted, with everything in it.
    </p>
  );
}
