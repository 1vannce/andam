import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { Say } from "@/components/say";
import { FieldBones, SectionBones, Skeleton, TitleBones } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { templates } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";
import { listTemplates } from "../list-templates";
import { OwnFormatForm } from "../own-format-form";

export const metadata: Metadata = { title: "New format" };

type Props = PageProps<"/formats/new">;

// A blank format has one empty part for the AI to write. A copy starts with all of
// the parts and rules of one of her formats.
const BLANK = { name: "", sections: [{ title: "", instructions: "" }], rules: [] };

export default function NewFormatPage({ searchParams }: Props) {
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
            </SectionBones>
          </Skeleton>
        }
      >
        <NewFormat searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewFormat({ searchParams }: Pick<Props, "searchParams">) {
  const picked = z.uuid().safeParse((await searchParams).from);
  const from = picked.success ? picked.data : undefined;

  const user = await requireUser();
  const { list, source } = await queryAsUser(async (tx) => ({
    list: await listTemplates(tx),
    source: from
      ? await tx.query.templates.findFirst({
          columns: { name: true, kind: true, sections: true, rules: true },
          where: eq(templates.id, from),
        })
      : undefined,
  }));

  return (
    <OwnFormatForm
      key={source ? from : "blank"}
      userId={user.id}
      format={
        source
          ? {
              name: source.name,
              sections: readSections(source.kind, source.sections),
              rules: source.rules,
            }
          : BLANK
      }
      copyOf={source?.name}
      sources={list.map(({ id, name }) => ({ id, name }))}
      from={source ? from : undefined}
    />
  );
}
