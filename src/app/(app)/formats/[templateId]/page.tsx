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
import { OWN_KIND, isEdited, isStarter, readSections, starterFor } from "@/lib/template-sections";
import { OwnFormatForm } from "../own-format-form";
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
  const sections = readSections(template.kind, template.sections);

  // A format she made can change in full. A starting format keeps its parts.
  if (template.kind === OWN_KIND) {
    return (
      <OwnFormatForm
        key={template.id}
        id={template.id}
        format={{ name: template.name, sections, rules: template.rules }}
      />
    );
  }

  return (
    <EditFormatForm
      key={template.id}
      template={{
        id: template.id,
        name: template.name,
        sections,
        rules: template.rules,
      }}
      canReset={Boolean(starterFor(template.kind))}
      edited={isEdited(template)}
      starter={isStarter(template.kind)}
    />
  );
}
