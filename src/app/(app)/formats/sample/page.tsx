import type { Metadata } from "next";
import { Suspense } from "react";
import { Say } from "@/components/say";
import { FieldBones, Skeleton } from "@/components/skeleton";
import { aiSettings } from "@/lib/ai";
import { readAiShare } from "@/lib/ai/share";
import { requireUser } from "@/lib/session";
import { FormatsSubpage } from "../formats-page";
import { SampleForm } from "./sample-form";

export const metadata: Metadata = { title: "A format from a sample" };
// "List the parts" asks the AI, which can take up to 55 seconds (src/lib/ai/groq.ts).
export const maxDuration = 60;

export default function SamplePage() {
  return (
    <FormatsSubpage title={<Say k="sample.title" />} text={<Say k="sample.text" />}>
      <Suspense
        fallback={
          <Skeleton>
            <FieldBones tall />
          </Skeleton>
        }
      >
        <Sample />
      </Suspense>
    </FormatsSubpage>
  );
}

async function Sample() {
  await requireUser();
  const ai = aiSettings();
  return <SampleForm initialShare={ai.enabled ? await readAiShare(ai) : null} />;
}
