import { cn } from "@/lib/utils";

// The card the character sits on. It is colored paper that is not a subject and not a
// link, so it does not darken on a hover. `.buddy-card` in src/app/globals.css has the
// colors of the buttons on it. The caller adds the paper's color.
export const BUDDY_CARD = "colored-paper buddy-card rounded-xl forced-colors:border";

// What the character does, and the two loose sheets behind it, which differ from the
// color of the card in each place.
const POSES = {
  // The Home greeting.
  wave: {
    sheets: ["fill-paper-yellow", "fill-paper-teal"],
    eyes: "M43 55v7M71 55v7",
    arms: ["M22 72q-11-4-13-16", "M92 72q11 6 14 16"],
  },
  // Empty screens: eyes closed, arms down.
  rest: {
    sheets: ["fill-paper-yellow", "fill-paper-blue"],
    eyes: "M38 59q5 5 10 0M66 59q5 5 10 0",
    arms: ["M22 76q-9 6-6 14", "M92 76q9 6 6 14"],
  },
  // The "Andam na!" finish: happy eyes, arms up.
  cheer: {
    sheets: ["fill-paper-pink", "fill-paper-teal"],
    eyes: "M38 61q5-6 10 0M66 61q5-6 10 0",
    arms: ["M22 72q-11-4-13-16", "M92 72q11-4 13-16"],
  },
} as const;

// Andam's character: the sheet of the logo with a face. Only on the Home greeting, empty
// screens and the finish, always on a BUDDY_CARD and beside text that says it all, so it
// is hidden from screen readers. The body is white and the face is dark in every look.
// The outline takes the text's color, so it also shows in Windows high contrast.
export function SheetBuddy({ pose, className }: { pose: keyof typeof POSES; className?: string }) {
  const { sheets, eyes, arms } = POSES[pose];
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0 overflow-visible", className)}
    >
      <g stroke="none">
        <rect x="37" y="12" width="62" height="80" rx="9" transform="rotate(11 68 52)" className={sheets[0]} />
        <rect x="29" y="14" width="62" height="80" rx="9" transform="rotate(-7 60 54)" className={sheets[1]} />
      </g>
      <path d="M37 100v10M75 100v10" />
      <g strokeWidth="4">
        <path
          d="M31 18h42l19 19v56a9 9 0 0 1-9 9H31a9 9 0 0 1-9-9V27a9 9 0 0 1 9-9z"
          className="fill-white"
        />
        <path d="M73 18v12a7 7 0 0 0 7 7h12z" className="fill-paper-gray" />
      </g>
      <g className="stroke-foreground">
        <path d={eyes} strokeWidth="6" />
        <path d="M47 73q10 11 20 0" strokeWidth="4.5" />
      </g>
      <g stroke="none" className="fill-paper-pink">
        <circle cx="35" cy="71" r="5" />
        <circle cx="79" cy="71" r="5" />
      </g>
      <path d={arms[0]} className={pose === "wave" ? "buddy-wave" : undefined} />
      <path d={arms[1]} />
    </svg>
  );
}
