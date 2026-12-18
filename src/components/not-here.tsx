import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";

export function NotHere() {
  return (
    <div className="flex flex-col items-start gap-4">
      <PageTitle>
        <Say k="notHere.title" />
      </PageTitle>
      <p className="text-muted-foreground">
        <Say k="notHere.text" />
      </p>
      <Link href="/" className={buttonVariants()}>
        <Say k="notHere.home" />
      </Link>
    </div>
  );
}
