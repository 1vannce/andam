"use client";

import { Popover } from "@base-ui/react/popover";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Say } from "@/components/say";
import { Sheets } from "@/components/sheets";
import { Button } from "@/components/ui/button";
import { read, store, tourKey, useStored, welcomeKey } from "@/lib/device-store";
import {
  TOUR_STEPS,
  answerInvite,
  markSeen,
  readTour,
  tourDue,
  writeTour,
  type TourPage,
  type TourState,
  type TourStep,
} from "@/lib/tour";
import { useText } from "@/lib/use-text";

// The longest wait for a page's parts to load before its tour starts without them.
const LONGEST_WAIT = 8000;

// Changes the stored tour state, from what is stored now, not from an older render.
function change(userId: string, next: (state: TourState) => TourState) {
  store(tourKey(userId), writeTour(next(readTour(read(tourKey(userId))))));
}

// Shown and not inside a page that Next.js keeps hidden.
const visible = (element: Element) =>
  typeof element.checkVisibility === "function"
    ? element.checkVisibility()
    : element.getClientRects().length > 0;

const findTarget = (selector: string) =>
  [...document.querySelectorAll(selector)].find(visible) ?? null;

// The page's parts are in once no skeleton shows.
const loaded = () => ![...document.querySelectorAll(".skeleton")].some(visible);

// The invite on the first visit, then this page's tour the first time it is opened.
// `waitForWelcome`: the account has a welcome message, which shows first on Home.
export function PageTour({
  userId,
  page,
  waitForWelcome,
}: {
  userId: string;
  page: TourPage;
  waitForWelcome: boolean;
}) {
  const stored = useStored(tourKey(userId));
  const welcomed = useStored(welcomeKey(userId));
  // The welcome is open on this page now. Once it closes, the invite takes the focus.
  const [afterWelcome, setAfterWelcome] = useState(false);
  if (waitForWelcome && welcomed === null && !afterWelcome) setAfterWelcome(true);
  // `undefined` means not known yet, as in ./(home)/welcome.tsx.
  if (stored === undefined || welcomed === undefined) return null;
  if (waitForWelcome && welcomed === null) return null;
  const state = readTour(stored);
  if (!state.invite && state.pages[page] !== "again") {
    return (
      <Invite
        takeFocus={afterWelcome}
        onAnswer={(yes) => change(userId, (now) => answerInvite(now, yes))}
      />
    );
  }
  return (
    <Bubbles
      due={tourDue(state, page)}
      steps={TOUR_STEPS[page]}
      onStart={() => change(userId, (now) => markSeen(now, page))}
    />
  );
}

// A line on Formats or Saved work after "Show again" for a page that needs a pick first.
export function PageTourHint({ userId, page }: { userId: string; page: "fill" | "item" }) {
  const stored = useStored(tourKey(userId));
  if (readTour(stored).pages[page] !== "again") return null;
  return (
    <p className="rounded-xl bg-accent p-4 font-semibold text-accent-foreground">
      <Say k={page === "fill" ? "tour.hint.fill" : "tour.hint.item"} />
    </p>
  );
}

function Invite({
  takeFocus,
  onAnswer,
}: {
  takeFocus: boolean;
  onAnswer: (yes: boolean) => void;
}) {
  // Next.js keeps visited pages, each with its own invite until it is answered.
  const id = useId();
  const box = useRef<HTMLElement>(null);
  // Once only: Next.js keeps the page, and coming back to it runs this again.
  const tookFocus = useRef(false);
  // The welcome closed and left nothing focused. The invite takes the focus, so a
  // keyboard reaches it without going through the whole page. Typing is never moved.
  useEffect(() => {
    if (!takeFocus || tookFocus.current || document.activeElement !== document.body) return;
    if (box.current && visible(box.current)) {
      tookFocus.current = true;
      box.current.focus();
    }
  }, [takeFocus]);
  return (
    // Above the phone's bottom bar, over the round +. Not modal: the page stays usable.
    <section
      ref={box}
      role="dialog"
      aria-labelledby={id}
      tabIndex={-1}
      className="tour-rise fixed outline-none focus-visible:ring-3 focus-visible:ring-ring inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-20 space-y-2 rounded-xl border-2 border-foreground bg-card p-4 text-card-foreground shadow-lg md:inset-x-auto md:right-8 md:bottom-8 md:w-96"
    >
      <Sheets className="size-8 text-foreground [--sheets-check:var(--card)]" />
      <h2 id={id} className="text-xl font-semibold">
        <Say k="tour.inviteTitle" />
      </h2>
      <p>
        <Say k="tour.inviteText" />
      </p>
      <div className="flex items-center justify-between gap-2 pt-2">
        <Button variant="ghost" className="-ml-4" onClick={() => onAnswer(false)}>
          <Say k="tour.skip" />
        </Button>
        <Button onClick={() => onAnswer(true)}>
          <Say k="tour.inviteYes" />
        </Button>
      </div>
    </section>
  );
}

type Run = {
  steps: TourStep[];
  at: number;
  target: Element;
  // The last step moved on because the real part was used: focus stays there.
  byTarget: boolean;
};

function Bubbles({
  due,
  steps,
  onStart,
}: {
  due: boolean;
  steps: TourStep[];
  onStart: () => void;
}) {
  const [run, setRun] = useState<Run | null>(null);
  const start = useRef(onStart);
  useLayoutEffect(() => {
    start.current = onStart;
  });

  // Starts once the page has loaded, with only the steps whose part is on the page.
  useEffect(() => {
    if (!due || run) return;
    const began = Date.now();
    let ready = false;
    const timer = setInterval(() => {
      if (!loaded() && Date.now() - began < LONGEST_WAIT) return;
      // A page can open with its form ready to type in, such as /tasks#add, so it looks
      // once more.
      if (!ready) {
        ready = true;
        return;
      }
      clearInterval(timer);
      // The tour would take the focus out of a field in use. It waits for the next visit.
      if (document.activeElement?.matches("input, select, textarea")) return;
      const found = steps.filter(({ target }) => findTarget(target));
      // Started counts as seen, so leaving the page halfway does not show it again.
      start.current();
      const target = found[0] && findTarget(found[0].target);
      if (target) setRun({ steps: found, at: 0, target, byTarget: false });
    }, 100);
    return () => clearInterval(timer);
  }, [due, run, steps]);

  // Leaving the page ends its tour. Next.js keeps the page, hidden, and this runs then.
  useEffect(() => () => setRun(null), []);

  // Moves on from step `from` only, so a tap that is also a focus moves on once. A part
  // gone since the tour started, such as from a list that changed, is passed over.
  const next = (from: number, byTarget: boolean) =>
    setRun((now) => {
      if (!now || now.at !== from) return now;
      for (let at = from + 1; at < now.steps.length; at++) {
        const target = findTarget(now.steps[at].target);
        if (target) return { ...now, at, target, byTarget };
      }
      return null;
    });

  useLayoutEffect(() => {
    if (!run) return;
    const { at, target, steps } = run;
    target.setAttribute("data-tour-on", "");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    // Using the real part counts as Next.
    const used = () => next(at, true);
    target.addEventListener("click", used);
    target.addEventListener("focusin", used);
    // The part can go while its bubble is open, such as a card the filter on Formats takes
    // out. The bubble then points at the step's part that shows now, or moves on without
    // one. This also runs when an element is hidden or removed. The focus stays put.
    const watch = new ResizeObserver(() => {
      if (visible(target)) return;
      const other = findTarget(steps[at].target);
      if (!other) return next(at, true);
      setRun((now) => (now?.target === target ? { ...now, target: other } : now));
    });
    watch.observe(target);
    return () => {
      watch.disconnect();
      target.removeAttribute("data-tour-on");
      target.removeEventListener("click", used);
      target.removeEventListener("focusin", used);
    };
  }, [run]);

  if (!run) return null;
  return (
    <Bubble
      // A new bubble for each step, so it is placed and read out afresh.
      key={run.at}
      anchor={run.target}
      text={run.steps[run.at].text}
      at={run.at}
      total={run.steps.length}
      takeFocus={!run.byTarget}
      onNext={() => next(run.at, false)}
      onSkip={() => setRun(null)}
    />
  );
}

function Bubble({
  anchor,
  text,
  at,
  total,
  takeFocus,
  onNext,
  onSkip,
}: {
  anchor: Element;
  text: TourStep["text"];
  at: number;
  total: number;
  takeFocus: boolean;
  onNext: () => void;
  onSkip: () => void;
}) {
  const t = useText();
  const nextButton = useRef<HTMLButtonElement>(null);
  const last = at === total - 1;
  // A phone's bottom bar covers the last 5 rem of the screen. Only drawn in the browser.
  const wide = matchMedia("(min-width: 768px)").matches;

  return (
    <Popover.Root
      open
      // Not modal, and a tap elsewhere keeps the bubble. Escape is the same as Skip.
      modal={false}
      onOpenChange={(open, details) => {
        if (!open && details.reason === "escape-key") onSkip();
      }}
    >
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          side="bottom"
          sideOffset={14}
          collisionPadding={{ top: 16, left: 16, right: 16, bottom: wide ? 16 : 96 }}
          className="z-20"
        >
          <Popover.Popup
            aria-label={t("tour.label")}
            initialFocus={takeFocus ? nextButton : false}
            finalFocus={false}
            className="tour-rise w-[min(20rem,calc(100vw-2rem))] space-y-2 rounded-xl border-2 border-foreground bg-card p-4 text-card-foreground shadow-lg outline-none"
          >
            <Popover.Arrow className="tour-arrow" />
            <p className="text-xs font-semibold text-muted-foreground">
              <Say k="tour.step" args={[at + 1, total]} />
            </p>
            <Popover.Description className="text-base font-semibold">
              <Say k={text} />
            </Popover.Description>
            <div className="flex items-center justify-between gap-2 pt-1">
              <Button variant="ghost" className="-ml-4" onClick={onSkip}>
                <Say k="tour.skip" />
              </Button>
              <Button ref={nextButton} onClick={onNext}>
                <Say k={last ? "tour.done" : "tour.next"} />
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
