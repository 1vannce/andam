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
      <Suspense fallback={<Closed />}>
        <Reason searchParams={searchParams} />
      </Suspense>
      <Link href="/sign-in" className={cn(buttonVariants({ variant: "outline" }))}>
        Back to sign in
      </Link>
      <ClearDrafts />
    </main>
  );
}

// `waiting` only picks the words: anyone can type it, and it lets nobody in.
async function Reason({ searchParams }: Pick<PageProps<"/not-open">, "searchParams">) {
  const { invite, waiting } = await searchParams;
  if (waiting) {
    return (
      <>
        <h1 className="text-3xl font-bold tracking-tight">You are in line</h1>
        <p className="text-base text-muted-foreground">
          Every place in Andam is taken for now, so you have been signed out. Sign in again
          another day: places go to the people who have waited longest. Andam sends no email
          about it.
        </p>
      </>
    );
  }
  return (
    <>
      <Closed />
      {/* The same line for a wrong and a full code, so nobody can test which codes are real. */}
      {invite && (
        <p role="alert" className="font-semibold text-destructive">
          That invite code did not work. It may be typed wrong, full or closed. Check it with
          the person who gave it to you.
        </p>
      )}
    </>
  );
}

const Closed = () => (
  <>
    <h1 className="text-3xl font-bold tracking-tight">Not open yet</h1>
    <p className="text-base text-muted-foreground">
      Andam is not open to this account. You have been signed out.
    </p>
  </>
);
