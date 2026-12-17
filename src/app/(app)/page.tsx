import { asc } from "drizzle-orm";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Loading, PageTitle } from "@/components/page-title";
import { SignOutButton } from "@/components/sign-out-button";
import { queryAsUser } from "@/db";
import { templates } from "@/db/schema";
import { firstName, getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { Welcome } from "./welcome";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <PageTitle>
          Kumusta
          <Suspense>
            <Name />
          </Suspense>
          !
        </PageTitle>
        <p className="text-lg text-muted-foreground">What are you making?</p>
      </div>
      <Suspense fallback={<Loading />}>
        <TemplateList />
      </Suspense>
      <Suspense>
        <WelcomeMessage />
      </Suspense>
    </div>
  );
}

async function Name() {
  const name = firstName((await getProfile())?.name);
  return name ? `, ${name}` : null;
}

async function WelcomeMessage() {
  const user = await requireUser();
  const profile = await getProfile();
  return profile?.welcomeMessage ? (
    <Welcome userId={user.id} message={profile.welcomeMessage} />
  ) : null;
}

async function TemplateList() {
  const list = await queryAsUser((tx) =>
    tx.query.templates.findMany({
      columns: { id: true, name: true, sections: true },
      orderBy: asc(templates.name),
    }),
  );

  if (list.length === 0) {
    return (
      <EmptyState
        title="No templates yet"
        example="A template keeps the format of one kind of task, such as a report with 5 parts. Yours are added when you sign in, so sign out and in again to get them."
      >
        <SignOutButton variant="default" />
      </EmptyState>
    );
  }
  return (
    <ul className="space-y-3">
      {list.map((template) => (
        <li key={template.id}>
          <Link
            href={`/fill/${template.id}`}
            className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
          >
            <span className="min-w-0 space-y-1">
              <span className="block text-xl font-semibold">{template.name}</span>
              <span className="line-clamp-2 text-muted-foreground">
                {template.sections.map((section) => section.title).join(", ")}
              </span>
            </span>
            <ChevronRightIcon aria-hidden className="size-6 shrink-0 text-primary" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
