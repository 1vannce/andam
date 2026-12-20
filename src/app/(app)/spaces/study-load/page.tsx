import { isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { FieldBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { spaces } from "@/db/schema";
import { StudyLoadForm } from "./study-load-form";

export const metadata: Metadata = { title: "Set up from your study load" };

export default function StudyLoadPage() {
  return (
    <div className="max-w-4xl space-y-4">
      <BackLink href="/spaces">
        <Say k="spaces.all" />
      </BackLink>
      <div className="space-y-2">
        <PageTitle>
          <Say k="load.title" />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k="load.intro" />
        </p>
      </div>
      <Suspense
        fallback={
          <Skeleton>
            <FieldBones />
          </Skeleton>
        }
      >
        <Load />
      </Suspense>
    </div>
  );
}

async function Load() {
  // Subjects she already has, so a row with the same name updates it.
  const active = await queryAsUser((tx) =>
    tx
      .select({ name: spaces.name, color: spaces.color })
      .from(spaces)
      .where(isNull(spaces.archivedAt)),
  );
  return <StudyLoadForm existing={active} />;
}
