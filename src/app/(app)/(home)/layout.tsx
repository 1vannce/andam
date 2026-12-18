import { asc } from "drizzle-orm";
import { ChevronRightIcon } from "lucide-react";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { PaneLink } from "@/components/pane-link";
import { Panes } from "@/components/panes";
import { SignOutButton } from "@/components/sign-out-button";
import { CardBones, LIST_PANE, Skeleton, TitleBones } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { templates } from "@/db/schema";
import { firstName, getProfile } from "@/lib/profile";

// Home is the list of templates. A picked one opens in ./fill.
export default function HomeLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense
      fallback={
        <Skeleton className={LIST_PANE}>
          <TitleBones line />
          <CardBones />
        </Skeleton>
      }
    >
      <Panes
        stack
        list={
          <>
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
            <Suspense
              fallback={
                <Skeleton>
                  <CardBones />
                </Skeleton>
              }
            >
              <TemplateList />
            </Suspense>
          </>
        }
      >
        {children}
      </Panes>
    </Suspense>
  );
}

async function Name() {
  const name = firstName((await getProfile())?.name);
  return name ? `, ${name}` : null;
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
          <PaneLink
            href={`/fill/${template.id}`}
            className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 hover:border-primary active:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
          >
            <span className="min-w-0 space-y-1">
              <span className="block text-xl font-semibold">{template.name}</span>
              <span className="line-clamp-2 text-muted-foreground in-aria-[current=page]:text-accent-foreground">
                {template.sections.map((section) => section.title).join(", ")}
              </span>
            </span>
            <ChevronRightIcon aria-hidden className="size-6 shrink-0 text-primary" />
          </PaneLink>
        </li>
      ))}
    </ul>
  );
}
