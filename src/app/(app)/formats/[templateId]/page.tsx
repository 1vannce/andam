import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { Say } from "@/components/say";
import { FieldBones, SectionBones, Skeleton, TitleBones } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { templates } from "@/db/schema";
import { isEdited, readSections, starterFor } from "@/lib/template-sections";
import { EditFormatForm } from "./edit-format-form";

export const metadata: Metadata = { title: "Edit format" };

type Props = PageProps<"/formats/[templateId]">;

export default function EditFormatPage({ params }: Props) {
  return (
    <div className="space-y-4">
      <BackLink href="/formats">
        <Say k="nav.formats" />
      </BackLink>
      <Suspense
        fallback={
          <Skeleton>
            <TitleBones />
            <FieldBones />
            <SectionBones>
              <FieldBones tall />
              <FieldBones tall />
            </SectionBones>
          </Skeleton>
        }
      >
        <EditFormat params={params} />
      </Suspense>
    </div>
  );
}

async function EditFormat({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).templateId);
  if (!id.success) notFound();

  const template = await queryAsUser((tx) =>
    tx.query.templates.findFirst({
      columns: { id: true, name: true, kind: true, sections: true, rules: true },
      where: eq(templates.id, id.data),
    }),
  );
  if (!template) notFound();

  return (
    <EditFormatForm
      key={template.id}
      template={{
        id: template.id,
        name: template.name,
        sections: readSections(template.kind, template.sections),
        rules: template.rules,
      }}
      canReset={Boolean(starterFor(template.kind))}
      edited={isEdited(template)}
    />
  );
}
