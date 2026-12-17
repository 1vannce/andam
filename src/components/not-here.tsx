import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { buttonVariants } from "@/components/ui/button";

export function NotHere() {
  return (
    <div className="flex flex-col items-start gap-4">
      <PageTitle>This page is not here</PageTitle>
      <p className="text-muted-foreground">
        The link may be old, or the item was removed.
      </p>
      <Link href="/" className={buttonVariants()}>
        Go home
      </Link>
    </div>
  );
}
