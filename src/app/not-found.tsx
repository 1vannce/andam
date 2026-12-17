import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 p-5">
      <h1 className="text-3xl font-bold tracking-tight">This page is not here</h1>
      <p className="text-muted-foreground">
        The link may be old, or the item was removed.
      </p>
      <Link href="/" className={buttonVariants()}>
        Go home
      </Link>
    </div>
  );
}
