import type { Icon } from "@phosphor-icons/react";
import {
  CardsIcon,
  CaretDownIcon,
  CaretRightIcon,
  FileTextIcon,
  NotePencilIcon,
  PlusIcon,
} from "@phosphor-icons/react/ssr";
import { and, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Bone, FormatBones, SectionBones, Skeleton } from "@/components/skeleton";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { spaces } from "@/db/schema";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { paperCorner, paperIcon, type SubjectColor } from "@/lib/subject-colors";
import { guideOf, isStarter, OWN_KIND, PACKS } from "@/lib/template-sections";
import type { PlainKey } from "@/lib/text";
import { cn } from "@/lib/utils";
import { MODULES, moduleOf } from "@/modules";
import { Tour } from "../tour";
import { OTHER } from "../course/limits";
import { RequestPack } from "../course/request-pack";
import { PickSubject } from "../spaces/[spaceId]/pick-subject";
import { FormatGroups } from "./format-groups";
import { listTemplates } from "./list-templates";

export const metadata: Metadata = { title: "Formats" };

const GRID = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";

// Every format as a paper. Tapping one opens the page to fill it in.
export default function FormatsPage({ searchParams }: PageProps<"/formats">) {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>
          <Say k="nav.formats" />
        </PageTitle>
        <Link
          href="/formats/new"
          data-tour="formats-own"
          className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}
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
      <Suspense
        fallback={
          <Skeleton>
            {/* The search box, one row for the buttons of the groups, then the first group. */}
            <Bone className="h-13 max-w-xl rounded-lg" />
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
        <FormatList searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <AskForPack />
      </Suspense>
      <Suspense>
        <LaterTour searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// Not over the formats to try right after a program was picked, but on the next visit.
async function LaterTour({ searchParams }: Pick<PageProps<"/formats">, "searchParams">) {
  return (await searchParams).try === "1" ? null : <Tour page="formats" />;
}

// Only for someone whose course is not on the list.
async function AskForPack() {
  const profile = await getProfile();
  if (profile?.course !== OTHER || !profile.courseName) return null;
  return <RequestPack courseName={profile.courseName} asked={profile.packRequestedAt !== null} />;
}

async function FormatList({ searchParams }: Pick<PageProps<"/formats">, "searchParams">) {
  const asked = await searchParams;
  // "Use a format" on a subject's page leads here with that subject picked.
  const picked = z.uuid().safeParse(asked.space);
  const [user, profile, { list, space }] = await Promise.all([
    requireUser(),
    // A program was just picked (../course/actions.ts).
    asked.try === "1" ? getProfile() : undefined,
    queryAsUser(async (tx) => ({
      list: await listTemplates(tx),
      space: picked.success
        ? await tx.query.spaces.findFirst({
            columns: { id: true, name: true },
            where: and(eq(spaces.id, picked.data), isNull(spaces.archivedAt)),
          })
        : undefined,
    })),
  ]);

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

  const formats = (
    <FormatGroups
      userId={user.id}
      groups={groups.map(({ id, title, about, color, Icon, list }) => ({
        id,
        title,
        heading: (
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
        ),
        cards: list.map((template) => ({
          id: template.id,
          name: template.name,
          card: <FormatCard template={template} color={color} Icon={Icon} />,
        })),
      }))}
    />
  );
  const toTry = profile?.course ? firstOf(profile.course, list) : [];
  if (toTry.length > 0) {
    return (
      <div className="space-y-8">
        <section aria-labelledby="try-one" className="space-y-4">
          <h2 id="try-one" className="text-2xl font-semibold">
            <Say k="formats.tryOne" />
          </h2>
          <ul className={GRID}>
            {toTry.map((template) => {
              const { color = null, Icon = FileTextIcon } = moduleOf(template.kind) ?? {};
              return (
                <li key={template.id} className="min-w-0">
                  <FormatCard template={template} color={color} Icon={Icon} />
                </li>
              );
            })}
          </ul>
        </section>
        {formats}
      </div>
    );
  }
  if (!space) return formats;
  return (
    <PickSubject userId={user.id} spaceId={space.id}>
      <p className="font-semibold wrap-anywhere">
        <Say k="formats.forSubject" args={[space.name]} />
      </p>
      {formats}
    </PickSubject>
  );
}

// Up to three of a program's formats, in the order of its pack. A program that is not listed
// gets the ones that fit any.
function firstOf<T extends { kind: string }>(course: string, list: T[]): T[] {
  const pack = PACKS.find(({ id }) => id === (course === OTHER ? "core" : course));
  return (pack?.formats ?? [])
    .flatMap(({ kind }) => list.find((template) => template.kind === kind) ?? [])
    .slice(0, 3);
}

// A format is a paper, so its card has a folded corner. The color is only there and behind
// the icon: a full colored card means a subject.
function FormatCard({
  template,
  color,
  Icon,
}: {
  template: Awaited<ReturnType<typeof listTemplates>>[number];
  color: SubjectColor | null;
  Icon: Icon;
}) {
  return (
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
      <span className="min-w-0 space-y-1 wrap-anywhere">
        <span className="block font-semibold break-words">{template.name}</span>
        <span className="line-clamp-3 text-sm text-muted-foreground">
          {/* One of the user's own has no guide, so it shows its parts. */}
          {guideOf(template.kind)?.about ??
            template.sections.map((section) => section.title).join(", ")}
        </span>
        {isStarter(template.kind) && (
          <span className="inline-block rounded-sm border border-border px-2 py-1 text-xs">
            <Say k="module.starterMark" />
          </span>
        )}
      </span>
    </Link>
  );
}
