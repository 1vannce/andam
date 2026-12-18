"use client";

import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";

// Shown when a page cannot load, such as when the database cannot be reached.
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <PageTitle>
        <Say k="error.title" />
      </PageTitle>
      <p className="text-muted-foreground">
        <Say k="error.text" />
      </p>
      <Button onClick={() => retry()}>
        <Say k="error.retry" />
      </Button>
    </div>
  );
}
