import { CaretRightIcon, GearSixIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { PaneLink } from "@/components/pane-link";
import { Say } from "@/components/say";
import { Panes } from "@/components/panes";
import { SignOutButton } from "@/components/sign-out-button";
import { CardBones, LIST_PANE, Skeleton, TitleBones } from "@/components/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { firstName, getProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { listTemplates } from "../formats/list-templates";
import { Today } from "./today";
import { TodayBones } from "./today-view";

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
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-2">
                <PageTitle>
                  <Suspense fallback={<Say k="home.greeting" args={[""]} />}>
                    <Greeting />
                  </Suspense>
                </PageTitle>
                <p className="text-base text-muted-foreground">
                  <Say k="home.question" />
                </p>
              </div>
              {/* The bottom bar has no room for Settings. From 768 px it is in the side menu. */}
              <Link
                href="/settings"
                className={cn(buttonVariants({ variant: "outline" }), "md:hidden")}
              >
                <GearSixIcon aria-hidden data-icon="inline-start" />
                <Say k="nav.settings" />
              </Link>
            </div>
            {/* On a laptop, Today is on the other side, in ./page.tsx. */}
            <Suspense fallback={<TodayBones className="lg:hidden" />}>
              <Today className="lg:hidden" />
            </Suspense>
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

// "Kumusta, Ana!" as one line. Text right after a line that changes with the
// language would be read with a gap, as in "Kumusta , Ana!".
async function Greeting() {
  const name = firstName((await getProfile())?.name);
  return <Say k="home.greeting" args={[name ?? ""]} />;
}

async function TemplateList() {
  const list = await queryAsUser(listTemplates);

  if (list.length === 0) {
    return (
      <EmptyState
        title={<Say k="home.noTemplates" />}
        example={<Say k="home.noTemplatesText" />}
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
            className="dog-ear flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 hover:border-input active:bg-muted aria-[current=page]:border-input aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
          >
            <span className="min-w-0 space-y-1">
              <span className="block text-xl font-semibold break-words">{template.name}</span>
              <span className="line-clamp-2 text-muted-foreground in-aria-[current=page]:text-accent-foreground">
                {template.sections.map((section) => section.title).join(", ")}
              </span>
            </span>
            <CaretRightIcon aria-hidden className="size-6 shrink-0 text-muted-foreground" />
          </PaneLink>
        </li>
      ))}
    </ul>
  );
}
