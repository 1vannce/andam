"use client";

import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";

// Shown when a page cannot load, such as when the database cannot be reached.
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <PageTitle>This did not load</PageTitle>
      <p className="text-muted-foreground">
        Check your connection, then try again. What you typed is still on this
        device.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </div>
  );
}
