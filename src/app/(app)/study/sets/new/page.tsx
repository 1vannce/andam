import { asc, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { ButtonBone, FieldBones, Skeleton } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { spaces } from "@/db/schema";
import { SetForm } from "../set-form";

export const metadata: Metadata = { title: "New study set" };

export default function NewSetPage() {
  return (
    <div className="max-w-4xl space-y-4">
      <BackLink href="/study">
        <Say k="study.pageTitle" />
      </BackLink>
      <div className="space-y-6">
        <div className="space-y-2">
          <PageTitle>
            <Say k="sets.new" />
          </PageTitle>
          <p className="text-muted-foreground">
            <Say k="sets.about" />
          </p>
        </div>
        <Suspense
          fallback={
            <Skeleton>
              <FieldBones />
              <FieldBones />
              <FieldBones />
              <ButtonBone />
            </Skeleton>
          }
        >
          <NewSet />
        </Suspense>
      </div>
    </div>
  );
}

async function NewSet() {
  const active = await queryAsUser((tx) =>
    tx.query.spaces.findMany({
      columns: { id: true, name: true },
      where: isNull(spaces.archivedAt),
      orderBy: asc(spaces.name),
    }),
  );
  return (
    <SetForm
      set={{ title: "", spaceId: null, examDate: null }}
      spaces={active.map((space) => ({ ...space, archived: false }))}
    />
  );
}
