import { asc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { Loading } from "@/components/page-title";
import { queryAsUser } from "@/db";
import { spaces, templates } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";
import { FillForm } from "./fill-form";

export const metadata: Metadata = { title: "New prompt" };

type Props = PageProps<"/fill/[templateId]">;

export default function FillPage({ params }: Props) {
  return (
    <div className="space-y-4">
      <BackLink href="/">All templates</BackLink>
      <Suspense fallback={<Loading />}>
        <Fill params={params} />
      </Suspense>
    </div>
  );
}

async function Fill({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).templateId);
  if (!id.success) notFound();

  const user = await requireUser();
  const { template, activeSpaces } = await queryAsUser(async (tx) => ({
    template: await tx.query.templates.findFirst({
      columns: { id: true, name: true, kind: true, sections: true, rules: true },
      where: eq(templates.id, id.data),
    }),
    activeSpaces: await tx.query.spaces.findMany({
      columns: { id: true, name: true },
      where: isNull(spaces.archivedAt),
      orderBy: asc(spaces.name),
    }),
  }));
  if (!template) notFound();

  return (
    <FillForm
      key={template.id}
      userId={user.id}
      template={{ ...template, sections: readSections(template.kind, template.sections) }}
      spaces={activeSpaces}
    />
  );
}
