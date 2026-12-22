<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Project instructions

## Project

- Purpose: Andam is a private study and work app. You save the format rules of a task once as a template, fill it in, and copy one ready prompt into an AI chat.
- Stack: Next.js 16 (App Router), TypeScript, React 19, Tailwind CSS 4, shadcn on Base UI with Phosphor icons, Supabase (Postgres, Auth), Drizzle with `postgres`, Zod, `marked`, CodeMirror 6 (the note editor), `docx`, `pdf-lib` with `@pdf-lib/fontkit`, MathJax 4 (server only), `unpdf` and Tesseract.js (browser only), Vitest with PGlite, Playwright. Planned, not installed yet: GSAP. Install it in the PR that first uses it.
- Environment: Node 24 in CI. Env var names are in `.env.example`.

## Commands

- Install: `npm install`
- Develop: `npm run dev` (http://localhost:3000)
- Single test: `npx vitest run src/proxy.test.ts`
- Verify: `npm run lint`, `npm run test:run`, `npm run build`
- Browser tests: `npm run test:e2e`. It builds the app and starts its own test servers, never the hosted ones. Run `npx playwright install chromium` once first. How to write one: `e2e/README.md`. When another worktree is running them, use other ports: `E2E_PORT_OFFSET=10 npm run test:e2e`
- Pictures of the screens, for a look check: `npm run look` (widths, themes, modes, languages: `e2e/README.md`)
- Make a migration after a change to `src/db/schema.ts`: `npm run db:generate` (does not connect to a database)
- `npm run db:migrate`, `npm run db:seed`, `npm run db:export`, `npm run invite` and `npm run limit` use the hosted database. Ask the owner before running them.
- Add a UI component: `npx shadcn@latest add <name>` (writes to `src/components/ui/`)

## Architecture and conventions

- The core never assumes it is a school app. A Space is a subject now and can be a class or a client later.
- Nothing about a real user is written into the code. Names, subjects and messages are data, loaded from `seed/private.json`, which git ignores. A committed `seed/example.json` may hold only made-up data.
- User rows: read and change them only with `queryAsUser` from `@/db`. It takes the user from the session and turns row level security on. The plain connection is the database owner, which skips it.
- New tables need an `owner_id`, the `ownerPolicies` in `src/db/schema.ts`, and a migration that revokes all privileges, then grants only what is needed, as in `drizzle/0001_grants.sql`. Add them to `src/db/as-user.test.ts`.
- Files: Storage can be called directly, past the app and its allowlist. So the rules of the `uploads` bucket in `drizzle/0004_uploads.sql` need the user's own folder and a `profiles` row. Only `setUpAccount` adds that row, as the database owner. Never grant insert on `profiles`. `src/db/uploads.test.ts` checks the rules.
- Access: `checkAccess` in `src/lib/access.ts` is the only place that decides who gets in: a listed email, or a row in `invite_uses`, which `takeSeat` in `src/db/invites.ts` adds during the sign-in callback. `invite_codes` and `invite_uses` have no policies and no grants, so users can never read a code or add a seat. `src/proxy.ts` runs it on every request except its public paths. Protected pages and actions also call `requireUser`.
- Uploads: the browser sends files straight to Storage (`src/app/(app)/files/`). Keep the file and its `items` row together, with the helpers in `src/lib/uploads.ts`. The types and size are in `src/lib/files.ts` and in the bucket, and a test compares them. A photo is made smaller on the device first (`src/lib/shrink-photo.ts`).
- Storage limit: 30 MB a person (`USUAL_LIMIT` in `src/lib/files.ts`, and `upload_limit` in `drizzle/0015_upload_limits.sql`), or their row in `upload_limits`, which has no policies and no grants and is set with `npm run limit`. The bucket's insert and update rules refuse someone at their limit, but Storage knows a file's size only after it arrives. So `startUpload` checks the size before, and `finishUpload` checks it again before it saves the row. Only uploaded files count.
- Google Drive: a picked file is an `items` row of kind `file` with a `drive_id` in place of a `file_path`. Only the link is kept, so it takes no storage, opens in Drive, and deleting it never touches the user's Drive. `src/lib/drive.ts` is the only code that talks to Google Drive, in the browser only, loaded with `import()` after a tap. It asks only for `drive.file`. Google's token stays in memory in `src/lib/drive-pass.ts`: never save it or send it to the server. Without the three `NEXT_PUBLIC_GOOGLE_` values the button is hidden.
- Saved work is the pasted text, kept as it is. `src/lib/document.ts` reads its Markdown into blocks, and the page, Word and PDF all draw those. A change there must never add, fill in or drop words. Load `docx` and `pdf-lib` only with `import()` when a download starts.
- Notes: a note the user writes in the app is an `items` row of kind `work` whose `templateKind` is `NOTE_KIND` (`src/lib/work.ts`), so it opens, downloads and deletes like other saved work. The Notes page lists them, and Saved work has them too. It has no format, and none may have that kind. The app calls it a "note", never "simple notes", which is an AI format. The text is plain Markdown: `src/lib/note-editor.ts` only draws it laid out while it is typed, and reads products, "~", tick boxes and formulas the way `src/lib/document.ts` does. Load that file only with `import()`. The buttons are in `src/lib/note-marks.ts`. A new note stays in `src/lib/device-store.ts` until it is saved. Ticked notes go in the prompt of Copy prompt and Send to AI, never to the built-in AI.
- Formulas: LaTeX between $ signs in saved work is drawn on the server by `src/lib/draw-formulas.ts`, with MathJax's TeX font and only the ams, physics, mhchem and cancel packages. The page, PDF and Word draw the same shapes, and only the shapes and attributes that `src/lib/formulas.ts` allows reach the page. A formula MathJax cannot draw shows as typed.
- Menu: `src/app/(app)/nav.tsx` holds a phone's five tabs, what is under More, and the round + (`bar-menu.tsx` draws both lists). The side menu from 768 px shows the same links in the same order. On a phone, a gear beside the logo (`layout.tsx`) also leads to Settings. The + shows only on the pages in `WITH_ADD`, never where something is written, read or answered. A saved work's own page tells the menu whether it is in Notes or in Saved work, with `item-tab.tsx`. The + is solid too, and does not count as the one main button.
- A list and its detail page are separate full-width pages, with a `BackLink` on the detail. The page has one scrollbar: no part of it scrolls up and down on its own.
- While a part loads, its `Suspense` shows a `Skeleton` from `src/components/skeleton.tsx` shaped like the real part, never a "Loading..." line. The waits and the shine are CSS in `src/app/globals.css`.
- A save of something the screen already shows, as in the look and language pickers, uses `useSave({ background: true })` with `SaveStatus`: a transition that is still running holds back page changes.
- Server actions that save go through `changeAsUser` in `src/lib/change-as-user.ts`. It checks the session, checks the input with Zod, and reports an ID that is not the user's own.
- Colors: only the tokens in `src/app/globals.css`. The eight `paper-` tokens, and a gray one for a subject with no color, are colored paper: the same in every look, with dark ink and side text from `.colored-paper`. A full colored card means a subject or something that belongs to it, such as its tile or its class today, and nothing else, except the card of the sheet character. Draw a subject's with `paper()` from `src/lib/subject-colors.ts`. A plain card can have paper on a part of it: saved work has its subject's color on top (`paperTop`), and a format has its group's color, from its module's manifest, behind the icon and on the folded corner (`paperIcon`, `paperCorner`), gray with no module. Icons in Settings use `paperIcon` too. The eight `subject-` tokens are also the same in every look: they mark a subject with a dot where its color is picked, on a task and on its days in the week strip, and with an icon chip on a plain card. The chip's icon comes from words in the subject's name, in `src/lib/subject-icons.ts`. `src/app/globals.test.ts` checks the contrast of all 8 looks and of every paper. `src/lib/look.ts` is the only code that changes the look.
- Scales: type sizes 12, 14, 16, 20, 24, 32 and 60 px (`text-xs` to `text-6xl`), spacing 4, 8, 12, 16, 24, 32 and 48 px, screen edges 16 px on a phone. Corners: `rounded-sm` chips and tick boxes, `rounded-md` sheets, `rounded-lg` buttons and fields, `rounded-xl` cards. Section headings on Home and Study are 24 px. The primary color is only for the main button, active tab, due-soon card, tick boxes, and today in the week strip. The main button is solid, and ink on the character's card, where a look's own color can be too light: `.buddy-card` sets the primary color to ink there, so the "Andam na!" stamp on it is ink too. Aim for one per screen: while a form is open, its Save is the main button and the one that opened it steps back. Subject chips are Duotone too, in the subject's color, or in dark ink on colored paper. `src/app/globals.test.ts` checks the sizes, gaps and corners.
- The sheet character: `src/components/sheet-buddy.tsx`, always on a `BUDDY_CARD` and hidden from screen readers. It shows only on the Home greeting, empty screens (`empty-state.tsx`) and the "Andam na!" finish (`finish-stamp.tsx`). Never on the fill page itself, lists or errors. Buttons on its card take their colors from `.buddy-card` in `src/app/globals.css`.
- App text: every line is in `src/lib/text/` (`en.ts`, `ceb.ts`, `tl.ts`, same keys). Show visible text with `<Say>` (`src/components/say.tsx`), and use `useText` only for attributes, options and messages kept in state. Server messages stay in English; a new one needs a matching `msg.` line, word for word. `src/lib/language.ts` is the only code that changes the language. The language mix only changes the AI prompt.
- Text typed into a template stays in the browser, through `src/lib/device-store.ts`. Anything private kept there must be removed by `clearDrafts` at sign-out.
- Next.js keeps visited pages mounted but hidden. Reset short-lived messages when a page is hidden, and use `useId` for IDs. A hidden page is still in the DOM, so do not use `:has()` to find which page is open.
- Phone keyboard: `src/lib/use-keyboard.ts` is the only code that finds it. `/items/new` and `/items/[itemId]` set `interactiveWidget: "resizes-content"` in `viewport`, so there the browser keeps `bottom: 0` on top of the keyboard. Never move something with a scroll in code: it lands a moment late. A page with that `viewport` must call `useKeyboard`, which also takes the bottom bar away.
- Full screen: `useFullScreen` in `src/lib/use-full-screen.ts` hides all of the page but one part, for a note being typed and for reading saved work. It adds a step to the browser's history, so a phone's Back button leaves it. The page still scrolls as one, and the part is not drawn again, so nothing typed is lost.
- A new public file needs its exact path in `src/proxy.ts`. `src/proxy.test.ts` checks that every other page and file needs sign-in.
- Privacy page: `src/app/privacy/page.tsx` is public and in plain English. Every line must be true in the code, so a change to what Andam keeps, sends, shows or deletes changes that page, and its date, in the same PR. It never reads a session or a user's rows.
- Delete my account: `src/app/(app)/settings/delete/` deletes the files as the user, then the account as the database owner (`deleteOwnAccount` in `src/db/index.ts`), and its rows go by "on delete cascade". The account stays when a file cannot be deleted. Anything new kept about a person must go too: a row in another table, a file, a cookie or a key in `src/lib/device-store.ts`.
- Contact address: `contactEmail` in `src/lib/contact.ts` is the only reader of `CONTACT_EMAIL`. Never write an address in the code. With none set, the privacy page says who to ask, and Report a problem in Settings, Help is not shown. Its email has only a page's name from a fixed list.
- Built-in AI: only `src/lib/ai/` talks to an AI service, and only on the server. The prompt is built on the server from the user's own rows, and only text is sent, never files. Each try takes a turn in `ai_requests` before the AI is asked, through `takeAiTurn` in `src/db/index.ts`, which counts everyone's turns as the database owner, under one lock for the whole app, so tries at the same moment cannot pass a limit. Never call the AI or open a second connection inside that lock. `AI_DAILY_TOTAL` is shared by the people of the last 7 days, at least 3 and at most `AI_DAILY_LIMIT` each (`shareOut` in `src/db/ai-turns.ts`). Users may only read their own rows: never grant `authenticated` insert on `ai_requests`. The total counts only people with a profile, and at most `AI_DAILY_LIMIT` rows of each. A try with no answer gives its turn back through `releaseAiTurn` in `src/db/index.ts`, which runs as the database owner and deletes only that fresh row. "Copy prompt" and Send to AI must keep working with AI help off. Every AI try goes through `askWithTurn` in `src/lib/ai/turn.ts`, which takes and gives back the turn.
- Modules: each lives in `src/modules/<name>/` with a manifest (`src/modules/types.ts`) that names its formats and any view of saved work. Only routes in `src/app/` read `src/modules/index.ts`. The core (`src/lib`, `src/db`, `src/components`) never imports a module, and `src/modules/modules.test.ts` checks it. A module's formats are still starting formats in `seed/packs/` and `docs/formats.md`.
- Course packs: each file in `seed/packs/` holds the starting formats of one course, and `subjectHints`, the words in a subject's name that suggest some of them on its page (`src/lib/subject-formats.ts`). `core.json` fits any course, and everyone gets it. The seed gives a person the packs named in their `packs`, or Education. Everyone else gets the pack of the course they pick on `/course`, or of their invite code, through `startCourse` in `src/db/course.ts`, which only adds formats. A new course is a new pack file, listed in `PACKS` in `src/lib/template-sections.ts`, with its formats in `docs/formats.md`, never new screens. A format's `kind` is unique across packs and never changes, since accounts are matched to their starting formats by it.
- Editing formats: `src/app/(app)/formats/actions.ts` changes only a format's name, each part's instructions and its rules. Parts (titles, order, blank kinds, saved detail labels) never change, since the prompt, the checks before saving and saved details lean on them. Reset copies the starting format from its pack. The seed never changes existing rows, so a changed starting format reaches an existing account only when the user resets it, and an untouched old copy then reads as not the same as the starting format. The parts rule is kept by the app only: users can still update their own `templates` rows through the Data API.
- Own formats: a format the user makes has the kind `OWN_KIND` ("own") in `src/lib/template-sections.ts`, so it has no starting format, is never seeded or reset, and is in no module. `addOwnFormat`, `changeOwnFormat` and `deleteOwnFormat` in `src/app/(app)/formats/actions.ts` change all of it, and only rows of that kind. Its parts need their own titles, since the checks before saving find parts by title. A part filled with saved details comes only from a copy.
- Study load: `src/app/(app)/spaces/study-load/` reads a PDF or photos in the browser with `src/lib/read-file.ts` and `parseStudyLoad` in `src/lib/study-load.ts`. Only the checked rows (name, color, days, time, room) reach the server.
- Saved details from a file: `src/lib/details-reader.ts` finds them in a study load, or in an old worksheet or lesson plan, and `src/app/(app)/settings/details-review.tsx` shows them to check, in Settings, on a subject's page and on the study load page. What it cannot find is left out, never guessed. A value that may be wrong has `check` and starts unticked.
- Photos and scans: `src/lib/read-photo.ts` reads them on the device with Tesseract.js, after `src/lib/clean-photo.ts` levels the page and takes out shadows and table lines. Load it only with `import()` when a photo or a scan is picked. Its files are copied to `public/reader/` by `scripts/copy-reader.mjs` before `dev` and `build`, and stay behind sign-in. Never let it fall back to its default, a public CDN.
- Private files: the name, program, section, A.Y. and semester on a study load are kept only when the user ticks them. Never keep the student ID, the fees, the file, the photos or their full text, and never send them to the server or an AI service.
- Never log a database error directly, since it can hold private values. Use `describeError`.
- The app never makes up lab data or observations. It marks blanks for the user to fill.
- Phone first. Every screen must also work at 768, 1024 and 1440 px wide, and every effect needs a reduced-motion version.
- Keep TypeScript on 5.x until `typescript-eslint` supports 7 (it needs TypeScript below 6.1).
- Commits use Conventional Commits. Do not add AI attribution to commits or PRs.

## Boundaries

- Never read or commit `.env` files. Only `.env.example` is tracked, with key names and no values (a test checks this).
- Never commit `seed/private.json`, `HANDOFF-STATUS.md`, real names, emails, grades or answers. The one real name allowed is the owner's copyright notice, in `LICENSE` and `README.md`.
- Never push to `main`. Open a PR. Changes to auth, the database, storage rules or CI are high risk and need a full review by the owner.

## Verification

- Before handing off: `npm run lint && npm run test:run && npm run build`
- After a change to a screen, sign-in or saving: `npm run test:e2e` too.
- CI (`.github/workflows/ci.yml`) runs lint, tests and build on every PR push, and the browser tests too once the PR is not a draft. Pushes to `main` run all four. A new push to a PR cancels its older run. To save Actions minutes, open a PR as a draft while it still changes, and mark it ready for review when it is done, which starts the browser tests. A draft's skipped browser tests count as passed, so after marking a PR ready, wait until its `e2e` check has passed on the last commit (`gh pr checks <n> --required --watch`, and not skipped) before merging.
- Review rules (what to flag, how serious it is, what to skip): `REVIEW.md`

## References

- Format rules for every starting template: `docs/formats.md`
