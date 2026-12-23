import type { PlainKey } from "@/lib/text";

// The page tours: a few bubbles that point at a page's real buttons, the first time
// the page is opened. Home and a format's page have the three steps instead
// (src/app/(app)/three-steps.tsx). Kept on the device only (src/lib/device-store.ts), per account.

export const TOUR_PAGES = ["subjects", "formats", "item", "tasks"] as const;
export type TourPage = (typeof TOUR_PAGES)[number];

// `target` finds the real part on the page, which carries `data-tour`. A step whose
// part is not on the page, such as the subjects when there are none, is left out.
// `above` puts the bubble over the part, so what comes after it can still be read.
export type TourStep = { target: string; text: PlainKey; above?: boolean };

const at = (name: string, inside = "") => `[data-tour="${name}"]${inside}`;

export const TOUR_STEPS: Record<TourPage, TourStep[]> = {
  subjects: [
    { target: at("subjects-load"), text: "tour.subjects.load" },
    { target: at("subjects-add"), text: "tour.subjects.add" },
    { target: at("subjects-tiles", " li"), text: "tour.subjects.tile" },
  ],
  formats: [
    { target: at("formats-list", " li"), text: "tour.formats.card" },
    { target: at("formats-own"), text: "tour.formats.own" },
  ],
  item: [
    { target: at("item-paper", " mark"), text: "tour.item.blank", above: true },
    { target: at("item-download"), text: "tour.item.download", above: true },
  ],
  tasks: [
    { target: at("tasks-add"), text: "tour.tasks.add" },
    { target: at("tasks-list", " li label"), text: "tour.tasks.tick" },
  ],
};

// Where "Show again" in Settings leads. A saved work needs a pick first,
// so it opens the list to pick from.
export const TOUR_PATHS: Record<TourPage, string> = {
  subjects: "/spaces",
  formats: "/formats",
  item: "/items",
  tasks: "/tasks",
};

// `invite` is the answer to "New here?": "on" shows each page's tour, "off" turns them
// all off. A page is "seen" once its tour started, and "again" after "Show again".
export type TourState = {
  invite?: "on" | "off";
  pages: Partial<Record<TourPage, "seen" | "again">>;
};

const isPage = (page: string): page is TourPage => (TOUR_PAGES as readonly string[]).includes(page);

// Anything stored that does not read as a state counts as nothing stored yet.
export function readTour(stored: string | null | undefined): TourState {
  if (!stored) return { pages: {} };
  try {
    const value: unknown = JSON.parse(stored);
    if (!value || typeof value !== "object") return { pages: {} };
    const { invite, pages } = value as Record<string, unknown>;
    const state: TourState = { pages: {} };
    if (invite === "on" || invite === "off") state.invite = invite;
    if (pages && typeof pages === "object") {
      for (const [page, mark] of Object.entries(pages)) {
        if (isPage(page) && (mark === "seen" || mark === "again")) state.pages[page] = mark;
      }
    }
    return state;
  } catch {
    return { pages: {} };
  }
}

export const writeTour = (state: TourState) => JSON.stringify(state);

// Whether this page's tour starts now. Nothing starts until the invite is answered.
export function tourDue(state: TourState, page: TourPage): boolean {
  const mark = state.pages[page];
  if (mark === "again") return true;
  return state.invite === "on" && mark !== "seen";
}

// For the list in Settings.
export function tourStatus(state: TourState, page: TourPage): "seen" | "off" | "new" {
  if (state.pages[page] === "seen") return "seen";
  if (state.invite === "off" && state.pages[page] !== "again") return "off";
  return "new";
}

export const answerInvite = (state: TourState, yes: boolean): TourState => ({
  ...state,
  invite: yes ? "on" : "off",
});

export const markSeen = (state: TourState, page: TourPage): TourState => ({
  ...state,
  pages: { ...state.pages, [page]: "seen" },
});

// Only this page comes back. Skip on the invite stays as it was for the others.
export const replayPage = (state: TourState, page: TourPage): TourState => ({
  invite: state.invite ?? "off",
  pages: { ...state.pages, [page]: "again" },
});

// Every page as new, with the invite answered yes.
export const replayAll = (): TourState => ({ invite: "on", pages: {} });
