import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Say } from "@/components/say";
import { requireUser } from "@/lib/session";
import { OwnFormatForm } from "../../own-format-form";
import { FormBones } from "../form-bones";

export const metadata: Metadata = { title: "New format" };

// One empty part, for the AI to write.
const EMPTY = { name: "", sections: [{ title: "", instructions: "" }], rules: [] };

export default function EmptyFormatPage() {
  return (
    <div className="space-y-4">
      <BackLink href="/formats/new">
        <Say k="own.ways" />
      </BackLink>
      <Suspense fallback={<FormBones />}>
        <EmptyFormat />
      </Suspense>
    </div>
  );
}

async function EmptyFormat() {
  const user = await requireUser();
  return <OwnFormatForm userId={user.id} format={EMPTY} />;
}
