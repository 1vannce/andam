import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Say } from "@/components/say";
import { ButtonBone, FieldBones, Skeleton } from "@/components/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/session";
import { SettingsPage } from "../settings-page";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = { title: "Delete my account" };

export default function DeleteAccountPage() {
  return (
    <SettingsPage title={<Say k="deleteAccount.title" />} text={<Say k="deleteAccount.text" />}>
      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">
          <Say k="deleteAccount.goes" />
        </h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            <Say k="deleteAccount.goesWork" />
          </li>
          <li>
            <Say k="deleteAccount.goesFiles" />
          </li>
          <li>
            <Say k="deleteAccount.goesFormats" />
          </li>
          <li>
            <Say k="deleteAccount.goesProfile" />
          </li>
        </ul>
      </section>
      <section className="space-y-3">
        <p>
          <Say k="deleteAccount.download" />
        </p>
        <Link href="/items" className={buttonVariants({ variant: "outline" })}>
          <Say k="deleteAccount.seeWork" />
        </Link>
      </section>
      <Suspense
        fallback={
          <Skeleton>
            <FieldBones />
            <ButtonBone />
          </Skeleton>
        }
      >
        <Form />
      </Suspense>
    </SettingsPage>
  );
}

async function Form() {
  await requireUser();
  return <DeleteAccountForm />;
}
