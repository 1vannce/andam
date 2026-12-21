import type { Metadata } from "next";
import { Suspense } from "react";
import { signIn } from "@/app/auth/actions";
import { Sheets } from "@/components/sheets";
import { COPYRIGHT } from "@/lib/copyright";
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
        </Suspense>
        <form action={signIn}>
          <SignInButton />
        </form>
        <p className="text-xs text-muted-foreground">
          {COPYRIGHT} All rights reserved.
        </p>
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
