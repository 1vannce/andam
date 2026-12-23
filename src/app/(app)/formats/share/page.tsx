import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Say } from "@/components/say";
import { FieldBones, SectionBones, Skeleton } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { showCode } from "@/db/invites";
import { classPacks } from "@/db/schema";
import { FormatsSubpage } from "../formats-page";
import { MAX_CLASS_PACKS } from "../limits";
import { listTemplates } from "../list-templates";
import { ShareForm } from "./share-form";
import { SharedPacks } from "./shared-packs";

export const metadata: Metadata = { title: "Share formats" };

export default function ShareFormatsPage() {
  return (
    <FormatsSubpage title={<Say k="share.title" />} text={<Say k="share.text" />}>
      <Suspense
        fallback={
          <Skeleton>
            <FieldBones />
            <SectionBones>
              <FieldBones />
              <FieldBones />
            </SectionBones>
          </Skeleton>
        }
      >
        <Share />
      </Suspense>
    </FormatsSubpage>
  );
}

async function Share() {
  const { formats, packs } = await queryAsUser(async (tx) => ({
    formats: await listTemplates(tx),
    packs: await tx.query.classPacks.findMany({
      columns: { id: true, name: true, code: true, formats: true, joined: true },
      orderBy: desc(classPacks.createdAt),
    }),
  }));
  return (
    <>
      {packs.length > 0 && (
        <SharedPacks
          packs={packs.map(({ code, formats, ...pack }) => ({
            ...pack,
            code: showCode(code),
            formats: formats.map(({ name }) => name).join(", "),
          }))}
        />
      )}
      {packs.length < MAX_CLASS_PACKS ? (
        <ShareForm formats={formats.map(({ id, name }) => ({ id, name }))} />
      ) : (
        <p>
          <Say k="share.tooMany" />
        </p>
      )}
    </>
  );
}
