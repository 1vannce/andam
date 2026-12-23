import type { Icon } from "@phosphor-icons/react";
import {
  CardsIcon,
  CaretDownIcon,
  CaretRightIcon,
  FileTextIcon,
  NotePencilIcon,
  PlusIcon,
} from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Bone, FormatBones, SectionBones, Skeleton } from "@/components/skeleton";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { getProfile } from "@/lib/profile";
import { paperCorner, paperIcon, type SubjectColor } from "@/lib/subject-colors";
import { isStarter, OWN_KIND } from "@/lib/template-sections";
import type { PlainKey } from "@/lib/text";
import { cn } from "@/lib/utils";
import { MODULES, moduleOf } from "@/modules";
import { Tour, TourHint } from "../tour";
import { OTHER } from "../course/limits";
import { RequestPack } from "../course/request-pack";
import { FormatGroups } from "./format-groups";
import { listTemplates } from "./list-templates";

export const metadata: Metadata = { title: "Formats" };

const GRID = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";

// Every format as a paper. Tapping one opens the page to fill it in.
export default function FormatsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>
          <Say k="nav.formats" />
        </PageTitle>
        <Link
          href="/formats/new"
          data-tour="formats-own"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          <PlusIcon aria-hidden data-icon="inline-start" />
          <Say k="own.make" />
        </Link>
      </div>
      <details className="group/more">
        {/* A summary drawn as a button has no marker, so the caret says it opens. */}
        <summary className={cn(buttonVariants({ variant: "gray" }), WRAPPING, "cursor-pointer")}>
          <Say k="formats.more" />
          <CaretDownIcon
            aria-hidden
            data-icon="inline-end"
            className="size-4 group-open/more:rotate-180"
          />
        </summary>
        <ul className="mt-2 max-w-md">
          {(
            [
              ["/formats/sample", "sample.title"],
              ["/formats/join", "join.title"],
              ["/formats/share", "share.title"],
            ] as const
          ).map(([href, k]) => (
            <li key={href} className="border-b border-border last:border-b-0">
              <Link
                href={href}
                className="flex min-h-13 items-center justify-between gap-3 rounded-lg py-2 font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
              >
                <span className="min-w-0 wrap-anywhere">
                  <Say k={k} />
                </span>
                <CaretRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </details>
      <TourHint page="fill" />
      <Suspense
        fallback={
          <Skeleton>
            {/* One row for the buttons of the groups, then the first group. */}
            <div className="flex gap-2 overflow-hidden">
              {["w-14", "w-20", "w-24", "w-24"].map((width, i) => (
                <Bone key={i} className={cn("h-12 shrink-0 rounded-lg", width)} />
              ))}
            </div>
            <SectionBones>
              <FormatBones className={GRID} />
            </SectionBones>
          </Skeleton>
        }
      >
        <FormatList />
      </Suspense>
      <Suspense>
        <AskForPack />
      </Suspense>
      <Tour page="formats" />
    </div>
  );
}

// Only for someone whose course is not on the list.
async function AskForPack() {
  const profile = await getProfile();
  if (profile?.course !== OTHER || !profile.courseName) return null;
  return <RequestPack courseName={profile.courseName} asked={profile.packRequestedAt !== null} />;
}

async function FormatList() {
  const list = await queryAsUser(listTemplates);

  if (list.length === 0) {
    return (
      <EmptyState
        title={<Say k="home.noTemplates" />}
        example={<Say k="home.noTemplatesText" />}
      >
        <Link href="/course" className={cn(buttonVariants())}>
          <Say k="course.pick" />
        </Link>
      </EmptyState>
    );
  }
  // Her own formats first, then formats grouped by the module that holds them, then the rest.
  const groups = [
    {
      id: "own",
      title: "own.group" as const,
      about: undefined,
      color: null,
      Icon: NotePencilIcon,
      list: list.filter(({ kind }) => kind === OWN_KIND),
    },
    ...MODULES.map(({ id, name, about, color, Icon, formats }) => ({
      id,
      title: name,
      about: about as PlainKey | undefined,
      color,
      Icon,
      list: list.filter(({ kind }) => formats.includes(kind)),
    })),
    {
      id: "more",
      title: "module.more" as const,
      about: undefined,
      color: null,
      Icon: FileTextIcon,
      list: list.filter(({ kind }) => kind !== OWN_KIND && !moduleOf(kind)),
    },
  ].filter((group) => group.list.length > 0);

  return (
    <FormatGroups
      groups={groups.map(({ id, title, about, color, Icon, list }) => ({
        id,
        title,
        list: (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <div className="min-w-0 space-y-1">
                <h2 className="text-2xl font-semibold">
                  <Say k={title} />
                </h2>
                {about && (
                  <p className="text-muted-foreground">
                    <Say k={about} />
                  </p>
                )}
              </div>
              {id === "study" && (
                <Link
                  href="/study"
                  className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}
                >
                  <CardsIcon aria-hidden data-icon="inline-start" />
                  <Say k="study.open" />
                </Link>
              )}
            </div>
            <FormatCards list={list} color={color} Icon={Icon} />
          </section>
        ),
      }))}
    />
  );
}

// A format is a paper, so its card has a folded corner. The color is only there and behind
// the icon: a full colored card means a subject.
function FormatCards({
  list,
  color,
  Icon,
}: {
  list: Awaited<ReturnType<typeof listTemplates>>;
  color: SubjectColor | null;
  Icon: Icon;
}) {
  return (
    <ul className={GRID}>
      {list.map((template) => (
        <li key={template.id} className="min-w-0">
          <Link
            href={`/fill/${template.id}`}
            className={cn(
              paperCorner(color),
              "flex h-full items-center gap-4 rounded-xl border border-border bg-card p-4 pr-8 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted",
            )}
          >
            <span aria-hidden className={paperIcon(color)}>
              <Icon weight="duotone" className="size-7" />
            </span>
            <span className="min-w-0 space-y-1">
              <span className="block font-semibold break-words">{template.name}</span>
              <span className="line-clamp-3 text-sm text-muted-foreground">
                {template.sections.map((section) => section.title).join(", ")}
              </span>
              {isStarter(template.kind) && (
                <span className="inline-block rounded-sm border border-border px-2 py-1 text-xs">
                  <Say k="module.starterMark" />
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
