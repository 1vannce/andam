import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ClearDrafts } from "./clear-drafts";

export const metadata: Metadata = { title: "Not open yet" };

export default function NotOpenPage() {
  return (
    <main
      lang="en"
      className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-12"
    >
      <h1 className="text-3xl font-bold tracking-tight">Not open yet</h1>
      <p className="text-base text-muted-foreground">
        Andam is not open to this account. You have been signed out.
      </p>
      <Link href="/sign-in" className={cn(buttonVariants({ variant: "outline" }))}>
        Use another account
      </Link>
      <ClearDrafts />
    </main>
  );
}
