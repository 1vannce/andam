import { describe, expect, test } from "vitest";
import { TEXT } from "./text";
import {
  TOUR_PAGES,
  TOUR_PATHS,
  TOUR_STEPS,
  answerInvite,
  markSeen,
  readTour,
  replayAll,
  replayPage,
  tourDue,
  tourStatus,
  writeTour,
} from "./tour";

const fresh = readTour(null);

describe("page tours", () => {
  test("nothing starts before the invite is answered", () => {
    for (const page of TOUR_PAGES) {
      expect(tourDue(fresh, page)).toBe(false);
      expect(tourStatus(fresh, page)).toBe("new");
    }
  });

  test("yes shows each page once, and a page counts as seen once it started", () => {
    const yes = answerInvite(fresh, true);
    expect(tourDue(yes, "subjects")).toBe(true);
    const seen = markSeen(yes, "subjects");
    expect(tourDue(seen, "subjects")).toBe(false);
    expect(tourStatus(seen, "subjects")).toBe("seen");
    expect(tourDue(seen, "formats")).toBe(true);
  });

  test("Skip on the invite turns every page off, and Show again brings back one", () => {
    const no = answerInvite(fresh, false);
    expect(TOUR_PAGES.filter((page) => tourDue(no, page))).toEqual([]);
    expect(tourStatus(no, "tasks")).toBe("off");
    const one = replayPage(no, "tasks");
    expect(TOUR_PAGES.filter((page) => tourDue(one, page))).toEqual(["tasks"]);
    expect(tourStatus(one, "tasks")).toBe("new");
    expect(tourDue(markSeen(one, "tasks"), "tasks")).toBe(false);
  });

  test("Show again before the invite answers it, so only that page shows", () => {
    const one = replayPage(fresh, "subjects");
    expect(one.invite).toBe("off");
    expect(TOUR_PAGES.filter((page) => tourDue(one, page))).toEqual(["subjects"]);
  });

  test("Show all again starts over with the tours on", () => {
    const all = replayAll();
    expect(TOUR_PAGES.every((page) => tourDue(all, page))).toBe(true);
  });

  test("the stored state reads back, and anything else counts as nothing", () => {
    const state = markSeen(answerInvite(fresh, true), "item");
    expect(readTour(writeTour(state))).toEqual(state);
    // A tour that is gone is dropped.
    expect(readTour('{"pages":{"home":"seen","tasks":"seen"}}')).toEqual({ pages: { tasks: "seen" } });
    for (const junk of ["", "1", "not json", "[]", '{"invite":"maybe","pages":{"x":"seen","subjects":1}}']) {
      expect(readTour(junk)).toEqual({ pages: {} });
    }
  });

  test("every page has 2 to 4 steps, a place to show again and its text", () => {
    for (const page of TOUR_PAGES) {
      expect(TOUR_STEPS[page].length).toBeGreaterThanOrEqual(2);
      expect(TOUR_STEPS[page].length).toBeLessThanOrEqual(4);
      expect(TOUR_PATHS[page]).toMatch(/^\//);
      for (const strings of Object.values(TEXT)) {
        expect(strings[`tour.page.${page}`]).toBeTruthy();
        for (const { text } of TOUR_STEPS[page]) expect(strings[text]).toBeTruthy();
      }
    }
  });
});
