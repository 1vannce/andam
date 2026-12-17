import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotOpenPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Not open yet</h1>
      <p className="text-muted-foreground">
        Andam is not open to this account. You have been signed out.
      </p>
      <Link
        href="/sign-in"
        className={cn(buttonVariants({ variant: "outline" }), "h-11 px-5")}
      >
        Use another account
      </Link>
    </main>
  );
}
