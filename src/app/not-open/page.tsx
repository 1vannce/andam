import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ClearDrafts } from "./clear-drafts";

export const metadata: Metadata = { title: "Not open yet" };

export default function NotOpenPage({ searchParams }: PageProps<"/not-open">) {
  return (
    <main
      lang="en"
      className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-12"
    >
      <h1 className="text-3xl font-bold tracking-tight">Not open yet</h1>
      <p className="text-base text-muted-foreground">
        Andam is not open to this account. You have been signed out.
      </p>
      <Suspense>
        <InviteProblem searchParams={searchParams} />
      </Suspense>
      <Link href="/sign-in" className={cn(buttonVariants({ variant: "outline" }))}>
        Back to sign in
      </Link>
      <ClearDrafts />
    </main>
  );
}

// The same line for a wrong and a full code, so nobody can test which codes are real.
async function InviteProblem({
  searchParams,
}: Pick<PageProps<"/not-open">, "searchParams">) {
  if (!(await searchParams).invite) return null;
  return (
    <p role="alert" className="font-semibold text-destructive">
      That invite code did not work. It may be typed wrong, full or closed. Check it with
      the person who gave it to you.
    </p>
  );
}
