import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Say } from "@/components/say";
import { FieldBones, Skeleton, TitleBones } from "@/components/skeleton";
import { aiSettings } from "@/lib/ai";
import { readAiShare } from "@/lib/ai/share";
import { requireUser } from "@/lib/session";
import { SampleForm } from "./sample-form";

export const metadata: Metadata = { title: "Use my teacher's instructions" };
// "Find the parts" asks the AI, which can take up to 55 seconds (src/lib/ai/groq.ts).
export const maxDuration = 60;

export default function SamplePage() {
  return (
    <div className="max-w-3xl space-y-2">
      <BackLink href="/formats/new">
        <Say k="own.ways" />
      </BackLink>
      <Suspense
        fallback={
          <Skeleton>
            <TitleBones line />
            <FieldBones tall />
          </Skeleton>
        }
      >
        <Sample />
      </Suspense>
    </div>
  );
}

async function Sample() {
  const user = await requireUser();
  const ai = aiSettings();
  return (
    <SampleForm userId={user.id} initialShare={ai.enabled ? await readAiShare(ai) : null} />
  );
}
