import { CaretDownIcon, CheckCircleIcon, CircleIcon } from "@phosphor-icons/react/ssr";
import { and, arrayOverlaps, count, desc, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { SectionBones, RowBones, Skeleton } from "@/components/skeleton";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { items, templates } from "@/db/schema";
import { examsOf, leavesOf, planOf, type Plan } from "@/lib/shelf";
import { workFormatsOf } from "@/lib/template-sections";
import { cn } from "@/lib/utils";
import { AddWorkFormats } from "./work-formats";

export const metadata: Metadata = { title: "School to work" };

// What a course leads to: a review plan for its exam from the user's own work, a portfolio of
// their best, and formats for the job.
export default function ShelfPage() {
  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-2">
        <BackLink href="/study">
          <Say k="study.pageTitle" />
        </BackLink>
        <PageTitle>
          <Say k="shelf.title" />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k="shelf.text" />
        </p>
      </div>
      <Suspense
        fallback={
          <Skeleton>
            <SectionBones>
              <RowBones count={4} />
            </SectionBones>
          </Skeleton>
        }
      >
        <Shelf />
      </Suspense>
    </div>
  );
}

async function Shelf() {
  const { course, exams, tagged, best, owned } = await queryAsUser(async (tx) => {
    const profile = await tx.query.profiles.findFirst({ columns: { course: true } });
    const exams = examsOf(profile?.course);
    const leaves = exams.flatMap(({ topics }) =>
      topics.flatMap((topic) => leavesOf(topic).map(({ id }) => id)),
    );
    const kinds = workFormatsOf(profile?.course).map(({ kind }) => kind);
    return {
      course: profile?.course,
      exams,
      tagged:
        leaves.length > 0
          ? await tx
              .select({ id: items.id, title: items.title, topics: items.reviewTopics })
              .from(items)
              .where(and(eq(items.kind, "work"), arrayOverlaps(items.reviewTopics, leaves)))
              .orderBy(desc(items.createdAt))
          : [],
      best: (await tx.select({ n: count() }).from(items).where(eq(items.inPortfolio, true)))[0].n,
      owned:
        kinds.length > 0
          ? await tx
              .select({ id: templates.id, kind: templates.kind, name: templates.name })
              .from(templates)
              .where(inArray(templates.kind, kinds))
          : [],
    };
  });
  const workFormats = workFormatsOf(course);

  return (
    <>
      {exams.length > 0 && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold">
              <Say k="shelf.review" />
            </h2>
            <p className="text-muted-foreground">
              <Say k="shelf.reviewText" />
            </p>
            <p className="font-semibold">
              <Say k="shelf.checkTopics" />
            </p>
          </div>
          {exams.map((exam) => {
            const plan = planOf(exam, tagged);
            return <ExamPlan key={plan.id} plan={plan} open={exams.length === 1 || plan.covered > 0} />;
          })}
        </section>
      )}

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold">
            <Say k="shelf.portfolio" />
          </h2>
          <p className="text-muted-foreground">
            <Say k="shelf.portfolioText" args={[best]} />
          </p>
        </div>
        <Link
          href={best > 0 ? "/shelf/portfolio" : "/items"}
          className={cn(buttonVariants(), WRAPPING)}
        >
          <Say k={best > 0 ? "shelf.makePortfolio" : "shelf.pickBest"} />
        </Link>
      </section>

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold">
            <Say k="shelf.formats" />
          </h2>
          <p className="text-muted-foreground">
            <Say k={workFormats.length > 0 ? "shelf.formatsText" : "shelf.noFormats"} />
          </p>
        </div>
        <ul className="space-y-2">
          {workFormats.map(({ kind, name }) => {
            const own = owned.find((format) => format.kind === kind);
            return (
              <li key={kind}>
                {own ? (
                  <Link
                    href={`/fill/${own.id}`}
                    className="flex min-h-12 items-center rounded-xl border border-border bg-card px-4 py-3 font-semibold break-words outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
                  >
                    {own.name}
                  </Link>
                ) : (
                  <span className="flex min-h-12 items-center rounded-xl border border-dashed border-border px-4 py-3 text-muted-foreground">
                    {name}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {workFormats.some(({ kind }) => !owned.some((format) => format.kind === kind)) && (
          <AddWorkFormats />
        )}
        {workFormats.length === 0 && (
          <Link href="/course" className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}>
            <Say k="course.pick" />
          </Link>
        )}
      </section>
    </>
  );
}

function ExamPlan({ plan, open }: { plan: Plan; open: boolean }) {
  return (
    <details open={open} className="group rounded-xl border border-border bg-card">
      <summary className="flex cursor-pointer items-center justify-between gap-3 rounded-xl p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 space-y-1">
          <span className="block font-semibold break-words">{plan.exam}</span>
          <span className="block text-sm text-muted-foreground">
            <Say k="shelf.covered" args={[plan.covered, plan.total]} />
          </span>
        </span>
        <CaretDownIcon aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-6 px-4 pb-4">
        {plan.topics.map((topic) => (
          <div key={topic.id} className="space-y-2">
            <h3 className="font-semibold">{topic.name}</h3>
            <ul className="space-y-3">
              {topic.leaves.map((leaf) => (
                <li key={leaf.id} className="flex gap-3">
                  {leaf.works.length > 0 ? (
                    <CheckCircleIcon aria-hidden weight="fill" className="size-5 shrink-0 text-primary" />
                  ) : (
                    <CircleIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0">
                    <p className="break-words">{leaf.name}</p>
                    {leaf.works.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        <Say k="shelf.nothing" />
                      </p>
                    ) : (
                      <ul>
                        {leaf.works.map((work) => (
                          <li key={work.id}>
                            <Link
                              href={`/items/${work.id}`}
                              className="inline-flex min-h-11 items-center rounded-sm font-semibold break-words outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring"
                            >
                              {work.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
