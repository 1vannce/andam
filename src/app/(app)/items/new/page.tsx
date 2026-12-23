import { asc, isNull } from "drizzle-orm";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { ButtonBone, FieldBones, Skeleton } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { spaces } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { NoteForm } from "./note-form";

export const metadata: Metadata = { title: "New note" };
// A phone's keyboard makes the page shorter, so the note's buttons stay on top of it.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

type Props = PageProps<"/items/new">;

// A note of the user's own: a blank page, with no format and no AI. A subject's page
// links here with `?space=` and its ID.
export default function NewNotePage({ searchParams }: Props) {
  return (
    <div className="max-w-4xl space-y-4">
      <BackLink href="/study">
        <Say k="study.pageTitle" />
      </BackLink>
      <div className="space-y-6">
        <PageTitle>
          <Say k="note.new" />
        </PageTitle>
        <Suspense
          fallback={
            <Skeleton>
              <FieldBones />
              <FieldBones />
              <FieldBones tall />
              <ButtonBone />
            </Skeleton>
          }
        >
          <NewNote searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function NewNote({ searchParams }: Pick<Props, "searchParams">) {
  const { space } = await searchParams;
  const user = await requireUser();
  const active = await queryAsUser((tx) =>
    tx.query.spaces.findMany({
      columns: { id: true, name: true },
      where: isNull(spaces.archivedAt),
      orderBy: asc(spaces.name),
    }),
  );
  // An address with an old or unknown subject starts with none.
  const spaceId = active.find(({ id }) => id === space)?.id ?? null;
  return (
    <NoteForm
      key={spaceId}
      userId={user.id}
      spaces={active.map((space) => ({ ...space, archived: false }))}
      initialSpaceId={spaceId}
    />
  );
}
