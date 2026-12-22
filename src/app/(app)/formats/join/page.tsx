import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Say } from "@/components/say";
import { FieldBones, Skeleton } from "@/components/skeleton";
import { readClassPack } from "@/db";
import type { ClassPack } from "@/db/class-packs";
import { describeError } from "@/db/describe-error";
import { FormatsSubpage } from "../formats-page";
import { ownFormatSchema } from "../own-format";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join with a code" };

type Props = PageProps<"/formats/join">;

export default function JoinPage({ searchParams }: Props) {
  return (
    <FormatsSubpage title={<Say k="join.title" />} text={<Say k="join.text" />}>
      <Suspense
        fallback={
          <Skeleton>
            <FieldBones />
          </Skeleton>
        }
      >
        <Join searchParams={searchParams} />
      </Suspense>
    </FormatsSubpage>
  );
}

// A pack is another user's, who could have written it past the app. So it is checked again
// here, and shown as plain text.
async function findPack(code: string): Promise<ClassPack | "failed" | undefined> {
  let pack;
  try {
    pack = await readClassPack(code);
  } catch (error) {
    unstable_rethrow(error);
    console.error("A code was not checked.", describeError(error));
    return "failed";
  }
  const formats = z.array(ownFormatSchema).safeParse(pack?.formats);
  return pack && formats.success
    ? { name: pack.name.slice(0, 200), formats: formats.data }
    : undefined;
}

async function Join({ searchParams }: Pick<Props, "searchParams">) {
  const typed = z.string().trim().min(1).max(40).safeParse((await searchParams).code);
  const code = typed.success ? typed.data : "";
  const pack = code ? await findPack(code) : undefined;
  return (
    <JoinForm
      key={code}
      code={code}
      pack={pack === "failed" ? undefined : pack}
      problem={!code || (pack && pack !== "failed") ? undefined : pack === "failed" ? "failed" : "notFound"}
    />
  );
}
