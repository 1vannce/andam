import { asc, eq, isNull } from "drizzle-orm";
import { ChevronLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Loading } from "@/components/page-title";
import { queryAsUser } from "@/db";
import { spaces, templates } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { FillForm } from "./fill-form";

export const metadata: Metadata = { title: "New prompt" };

type Props = PageProps<"/fill/[templateId]">;

export default function FillPage({ params }: Props) {
  return (
    <div className="space-y-4">
      <Link
        href="/"
        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ChevronLeftIcon aria-hidden className="size-5" />
        All templates
      </Link>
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
      columns: { id: true, name: true, sections: true, rules: true },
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
      template={template}
      spaces={activeSpaces}
    />
  );
}
