import { asc, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { FoldCard } from "@/components/fold-card";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { ButtonBone, RowBones, Skeleton, TitleBones } from "@/components/skeleton";
import { SendSetLink } from "@/components/send-set-link";
import { SubjectChip } from "@/components/subject-chip";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { items, spaces, templates } from "@/db/schema";
import { aiSettings } from "@/lib/ai";
import { readAiShare } from "@/lib/ai/share";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { readWork } from "@/lib/work";
import { READ_KINDS } from "@/lib/work-limits";
import { MakeForSet } from "@/modules/study/make-for-set";
import { isToPractice, type StudyItem } from "../../list-study";
import { ExamDay } from "../exam-day";
import { KindName } from "../kind-name";
import { readSet } from "../read-sets";
import { DeleteSet, SetForm } from "../set-form";
import { AddItems, SetItems } from "../set-items";

export const metadata: Metadata = { title: "Study set" };
// Making flashcards or a quiz asks the AI (src/lib/ai/groq.ts).
export const maxDuration = 60;

type Props = PageProps<"/study/sets/[setId]">;

export default function SetPage({ params }: Props) {
  return (
    <div className="max-w-4xl space-y-4">
      <BackLink href="/study">
        <Say k="study.pageTitle" />
      </BackLink>
      <Suspense
        fallback={
          <Skeleton>
            <TitleBones />
            <ButtonBone className="w-40" />
            <RowBones count={4} />
          </Skeleton>
        }
      >
        <Load params={params} />
      </Suspense>
    </div>
  );
}

async function Load({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).setId);
  if (!id.success) notFound();
  const user = await requireUser();
  const ai = aiSettings();
  const [found, share] = await Promise.all([
    queryAsUser(async (tx) => {
      const read = await readSet(tx, id.data);
      if (!read) return undefined;
      const works = read.toRead.filter(({ isFile }) => !isFile).map(({ id }) => id);
      return {
        ...read,
        // How long each text is, for what can go to the built-in AI at once.
        texts:
          works.length > 0
            ? await tx
                .select({ id: items.id, title: items.title, content: items.content })
                .from(items)
                .where(inArray(items.id, works))
            : [],
        spaces: await tx.query.spaces.findMany({
          columns: { id: true, name: true, color: true, archivedAt: true },
          orderBy: asc(spaces.name),
        }),
        formats: await tx.query.templates.findMany({
          columns: { id: true, kind: true },
          where: inArray(templates.kind, [...READ_KINDS, "quiz", "flashcards"]),
          orderBy: asc(templates.createdAt),
        }),
      };
    }),
    ai.enabled ? readAiShare(ai) : null,
  ]);
  if (!found) notFound();

  const { set, toRead, toPractice, rest, texts } = found;
  const space = found.spaces.find(({ id }) => id === set.spaceId);
  // The page of a format with this set's notes and files ticked.
  const chat = (...kinds: string[]) => {
    const format = kinds.flatMap((kind) => found.formats.find((one) => one.kind === kind) ?? [])[0];
    return format && `/fill/${format.id}?set=${set.id}`;
  };
  const toChat = chat("reviewer", "simple-notes");
  const rows = (list: StudyItem[]) =>
    list.map((item) => ({
      id: item.id,
      title: item.title,
      isFile: item.isFile,
      kind: <KindName {...item} />,
      group: isToPractice(item.kind) ? item.kind : "read",
    }));
  const count = toRead.length + toPractice.length;
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="space-y-2">
          <PageTitle>{set.title}</PageTitle>
          {set.examDate && (
            <p className="font-semibold">
              <ExamDay date={set.examDate} />
            </p>
          )}
          {space && (
            <p className="flex items-center gap-2">
              <SubjectChip name={space.name} color={space.color} />
              <span className="min-w-0 wrap-anywhere">{space.name}</span>
            </p>
          )}
        </div>
        {count > 0 && (
          <Link href={`/study/sets/${set.id}/go`} className={cn(buttonVariants(), WRAPPING)}>
            <Say k="sets.start" />
          </Link>
        )}
      </div>

      {count === 0 && (
        <p className="text-muted-foreground">
          <Say k="sets.empty" />
        </p>
      )}
      {toRead.length > 0 && (
        <Part title={<Say k="study.toRead" />}>
          <SetItems setId={set.id} rows={rows(toRead)} />
          {toChat && (
            <SendSetLink userId={user.id} setId={set.id} href={toChat}>
              <Say k="sets.toChat" />
            </SendSetLink>
          )}
        </Part>
      )}
      {toPractice.length > 0 && (
        <Part title={<Say k="study.toPractice" />}>
          <SetItems setId={set.id} rows={rows(toPractice)} />
        </Part>
      )}
      {share && texts.length > 0 && (
        <MakeForSet
          setId={set.id}
          userId={user.id}
          today={share}
          // In the order of the list.
          works={toRead.flatMap(({ id, title }) => {
            const text = texts.find((row) => row.id === id);
            return text ? [{ id, title, length: readWork(text.content).text.trim().length }] : [];
          })}
          chat={{ flashcards: chat("flashcards"), quiz: chat("quiz") }}
        />
      )}

      <div className="space-y-3">
        <FoldCard
          open={count === 0}
          title={<Say k="sets.add" />}
          value={<Say k="sets.canAdd" args={[rest.length]} />}
        >
          {rest.length > 0 ? (
            <AddItems setId={set.id} rows={rows(rest)} />
          ) : (
            <p className="text-muted-foreground">
              <Say k="sets.nothingToAdd" />
            </p>
          )}
        </FoldCard>
        <FoldCard title={<Say k="sets.change" />}>
          <SetForm
            set={set}
            spaces={found.spaces.map(({ id, name, archivedAt }) => ({
              id,
              name,
              archived: archivedAt !== null,
            }))}
            setId={set.id}
          />
        </FoldCard>
      </div>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          <Say k="sets.deleteNote" />
        </p>
        <div className="flex flex-wrap gap-2">
          <DeleteSet setId={set.id} />
        </div>
      </div>
    </div>
  );
}

const Part = ({ title, children }: { title: ReactNode; children: ReactNode }) => (
  <section className="space-y-3">
    <h2 className="text-2xl font-semibold">{title}</h2>
    {children}
  </section>
);
