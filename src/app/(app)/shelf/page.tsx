import { CheckCircleIcon, CircleIcon } from "@phosphor-icons/react/ssr";
import { and, arrayOverlaps, count, desc, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { FoldCard } from "@/components/fold-card";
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

export const metadata: Metadata = { title: "Exam review and portfolio" };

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
          </div>
          {/* How it works, until the first topic has work. */}
          {tagged.length === 0 && (
            <div className="space-y-4 rounded-xl bg-muted p-4">
              <ol className="list-decimal space-y-2 pl-6 marker:font-semibold">
                {(["shelf.step1", "shelf.step2", "shelf.step3"] as const).map((k) => (
                  <li key={k} className="pl-1">
                    <Say k={k} />
                  </li>
                ))}
              </ol>
              <Link
                href="/items"
                className={cn(buttonVariants({ variant: best > 0 ? "gray" : "default" }), WRAPPING)}
              >
                <Say k="shelf.pickBest" />
              </Link>
            </div>
          )}
          <div className="space-y-3">
            {exams.map((exam) => {
              const plan = planOf(exam, tagged);
              return <ExamPlan key={plan.id} plan={plan} />;
            })}
          </div>
          <p className="text-sm text-muted-foreground">
            <Say k="shelf.checkTopics" />
          </p>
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
        {best > 0 ? (
          <Link href="/items/download?best=1" className={cn(buttonVariants(), WRAPPING)}>
            <Say k="shelf.makePortfolio" />
          </Link>
        ) : (
          // The steps above already lead there.
          (exams.length === 0 || tagged.length > 0) && (
            <Link href="/items" className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}>
              <Say k="shelf.pickBest" />
            </Link>
          )
        )}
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

// Closed until the user has work in it, with how far they are on the card.
function ExamPlan({ plan }: { plan: Plan }) {
  return (
    <FoldCard
      level="h3"
      open={plan.covered > 0}
      title={plan.exam}
      value={
        <>
          <Say k="shelf.covered" args={[plan.covered, plan.total]} />
          {/* The line above says the same in words. */}
          <span aria-hidden className="mt-2 block h-2 w-48 max-w-full overflow-hidden rounded-full bg-accent">
            <span
              className="block h-full bg-accent-foreground"
              style={{ width: `${(plan.covered / plan.total) * 100}%` }}
            />
          </span>
        </>
      }
    >
      <div className="space-y-6">
        {plan.topics.map((topic) => (
          <div key={topic.id} className="space-y-2">
            <h4 className="font-semibold">{topic.name}</h4>
            <ul className="space-y-2">
              {topic.leaves.map((leaf) => (
                <li key={leaf.id} className="flex gap-3">
                  {leaf.works.length > 0 ? (
                    <CheckCircleIcon aria-hidden weight="fill" className="size-6 shrink-0 text-primary" />
                  ) : (
                    <CircleIcon aria-hidden className="size-6 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0">
                    <p className="break-words">
                      {leaf.name}
                      {/* The empty circle says it to everyone else. */}
                      {leaf.works.length === 0 && (
                        <span className="sr-only">
                          {": "}
                          <Say k="shelf.nothing" />
                        </span>
                      )}
                    </p>
                    {leaf.works.length > 0 && (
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
    </FoldCard>
  );
}
