import { PACKS } from "./template-sections";

// The School to work page: the exams of a course, and which topics have work of the user's own.

export type Exam = NonNullable<(typeof PACKS)[number]["review"]>[number];
export const examsOf = (course: string | null | undefined): Exam[] =>
  PACKS.find(({ id }) => id === course)?.review ?? [];

// What work is tagged with: each subtopic, or the topic itself when it has none.
export type Leaf = { id: string; name: string };
export const leavesOf = (topic: Exam["topics"][number]): Leaf[] =>
  topic.subtopics ?? [{ id: topic.id, name: topic.name }];

const ALL = new Set(
  PACKS.flatMap(({ review = [] }) =>
    review.flatMap(({ topics }) => topics.flatMap((topic) => leavesOf(topic).map(({ id }) => id))),
  ),
);
export const isTopic = (id: string) => ALL.has(id);

export type TaggedWork = { id: string; title: string; topics: string[] };

// The exam with the work of each topic, and how many of its topics have any.
export function planOf(exam: Exam, works: TaggedWork[]) {
  const topics = exam.topics.map((topic) => ({
    id: topic.id,
    name: topic.name,
    leaves: leavesOf(topic).map((leaf) => ({
      ...leaf,
      works: works.filter(({ topics }) => topics.includes(leaf.id)).map(({ id, title }) => ({ id, title })),
    })),
  }));
  const leaves = topics.flatMap(({ leaves }) => leaves);
  return {
    id: exam.id,
    exam: exam.exam,
    topics,
    total: leaves.length,
    covered: leaves.filter(({ works }) => works.length > 0).length,
  };
}
export type Plan = ReturnType<typeof planOf>;
