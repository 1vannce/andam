import type { ReactNode } from "react";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";

// One page of Settings, with the way back to the menu.
export function SettingsPage({
  title,
  text,
  children,
}: {
  title: ReactNode;
  text?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-2">
        <BackLink href="/settings">
          <Say k="nav.settings" />
        </BackLink>
        <PageTitle>{title}</PageTitle>
        {text && <p className="text-muted-foreground">{text}</p>}
      </div>
      {children}
    </div>
  );
}
