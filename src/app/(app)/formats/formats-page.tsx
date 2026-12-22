import type { ReactNode } from "react";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";

// A page under Formats, with the way back to the list.
export function FormatsSubpage({
  title,
  text,
  children,
}: {
  title: ReactNode;
  text: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-2">
        <BackLink href="/formats">
          <Say k="nav.formats" />
        </BackLink>
        <PageTitle>{title}</PageTitle>
        <p className="text-muted-foreground">{text}</p>
      </div>
      {children}
    </div>
  );
}
