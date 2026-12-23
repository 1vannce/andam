import { expect, test } from "vitest";
import { examsOf, isTopic, leavesOf, planOf } from "./shelf";
import { COURSES, formatsOfPacks, isStarter, workFormatsOf } from "./template-sections";

test("a plan counts the topics that have work, and lists it under each", () => {
  const [exam] = examsOf("education");
  const [first, second] = exam.topics.flatMap(leavesOf);
  const plan = planOf(exam, [
    { id: "a", title: "Grammar notes", topics: [first.id, second.id] },
    { id: "b", title: "Old work", topics: ["a-topic-of-another-exam"] },
  ]);
  expect(plan.covered).toBe(2);
  expect(plan.total).toBe(exam.topics.flatMap(leavesOf).length);
  expect(plan.topics[0].leaves[0].works).toEqual([{ id: "a", title: "Grammar notes" }]);
});

test("a topic with no topics under it is tagged itself", () => {
  expect(leavesOf({ id: "x", name: "X" })).toEqual([{ id: "x", name: "X" }]);
  expect(isTopic("not-a-topic")).toBe(false);
});

test("a course with no exam, and no course, have no plan", () => {
  for (const course of ["business", "other", null, undefined]) expect(examsOf(course)).toEqual([]);
});

test("every course has work formats, and none comes before the user adds it", () => {
  for (const { id } of COURSES) {
    const work = workFormatsOf(id).map(({ kind }) => kind);
    expect(work.length, id).toBeGreaterThan(0);
    expect(work.every(isStarter), id).toBe(true);
    const given = formatsOfPacks([id]).map(({ kind }) => kind);
    expect(given.filter((kind) => work.includes(kind)), id).toEqual([]);
  }
  expect(workFormatsOf("other")).toEqual([]);
});
