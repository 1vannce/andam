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
- `npm run db:migrate`, `npm run db:seed`, `npm run db:export`, `npm run invite`, `npm run limit`, `npm run courses` and `npm run ai-use` use the hosted database. Ask the owner before running them.
- Add a UI component: `npx shadcn@latest add <name>` (writes to `src/components/ui/`)

## Architecture and conventions

### Data and privacy

- The core never assumes it is a school app. A Space is a subject now and can be a class or a client later.
- Nothing about a real user is written into the code. Names, subjects and messages are data, loaded from `seed/private.json`, which git ignores. A committed `seed/example.json` may hold only made-up data.
- User rows: read and change them only with `queryAsUser` from `@/db`. It takes the user from the session and turns row level security on. The plain connection is the database owner, which skips it.
- Saving any row needs a `profiles` row, in the rules of the database too (`letIn` in `src/db/schema.ts`), since anyone with a Google account can call the Data API past the app and its allowlist. A test that saves as a user gives them a profile first.
- New tables need an `owner_id`, the `ownerPolicies` in `src/db/schema.ts`, and a migration that revokes all privileges, then grants only what is needed, as in `drizzle/0001_grants.sql`. Add them to `src/db/as-user.test.ts`.
- Server actions that save go through `changeAsUser` in `src/lib/change-as-user.ts`. It checks the session, checks the input with Zod, and reports an ID that is not the user's own.
- A new public file needs its exact path in `src/proxy.ts`. `src/proxy.test.ts` checks that every other page and file needs sign-in.
- Privacy page: `src/app/privacy/page.tsx` is public and in plain English. Every line must be true in the code, so a change to what Andam keeps, sends, shows or deletes changes that page, and its date, in the same PR. It never reads a session or a user's rows.
- Private files: the name, program, section, A.Y. and semester on a study load are kept only when the user ticks them. Never keep the student ID, the fees, the file, the photos or their full text, and never send them to the server or an AI service.
- Never log a database error directly, since it can hold private values. Use `describeError`.
- The app never makes up lab data or observations. It marks blanks for the user to fill.

### Code and screens

- Client files must not bring Drizzle or the course packs to the browser: the fixed choices (themes, modes, languages, task statuses) are in `src/lib/choices.ts` and the limits of saved work in `src/lib/work-limits.ts`, both with no imports. `src/client-imports.test.ts` checks it.
- App text: every line is in `src/lib/text/` (`en.ts`, `ceb.ts`, `tl.ts`, same keys). Show visible text with `<Say>` (`src/components/say.tsx`), and use `useText` only for attributes, options and messages kept in state. Server messages stay in English; a new one needs a matching `msg.` line, word for word. `src/lib/language.ts` is the only code that changes the language. The language mix only changes the AI prompt.
- Text typed into a template stays in the browser, through `src/lib/device-store.ts`. Anything private kept there must be removed by `clearDrafts` at sign-out, which asks first when `hasUnsaved` finds text. A new draft field that holds no text of the user's goes in `NO_WORK` there. Changes to saved work or a note that are not saved yet are kept there too, with `src/lib/edit-draft.ts`.
- A save must not clear text typed while it was on its way: clear a box only if it still holds what was sent.
- Next.js keeps visited pages mounted but hidden. Reset short-lived messages when a page is hidden, and use `useId` for IDs. A hidden page is still in the DOM, so do not use `:has()` to find which page is open.
- Phone first. Every screen must also work at 768, 1024 and 1440 px wide, and every effect needs a reduced-motion version.
- Keep TypeScript on 5.x until `typescript-eslint` supports 7 (it needs TypeScript below 6.1).
- Commits use Conventional Commits. Do not add AI attribution to commits or PRs.

### Before you change one of these

Read its section in `docs/architecture.md` first. The rule here always holds; the section has the rest. When your change makes a line there untrue, fix the line in the same PR.

| Section | Read it for | Always |
|---|---|---|
| Access and accounts | `src/lib/access.ts`, `src/proxy.ts`, invites, sign-in, deleting an account, the contact address | Only `checkAccess` decides who gets in. Protected pages and actions also call `requireUser`. Anything new kept about a person is deleted with the account |
| Files and storage | Uploads, the bucket, storage limits, Google Drive | Anyone can call Storage past the app, so its rules must hold alone. Never grant insert on `profiles`. Never save Google's token or send it to the server |
| Reading files on the device | Study loads, photos, scans, saved details | Files are read in the browser. Only what the user checked reaches the server |
| Built-in AI | `src/lib/ai/`, AI buttons, limits, the 18+ tick | Only `src/lib/ai/` talks to an AI service, on the server, with text and never files. Every try goes through `askWithTurn`. Never grant `authenticated` insert on `ai_requests` |
| Filling and sending | The fill page, "Check and send", `src/lib/prompt.ts` | The text shown, copied and shared is one value, from `promptPieces`. Nothing leaves before a tap |
| Saved work and notes | `src/lib/document.ts`, Word and PDF, notes, formulas, "Check what's missing" | Never add, fill in or drop the user's words |
| Study | Study, study sets, exam review, portfolio | A new kind to study from goes in `list-study.ts` |
| Formats and modules | `seed/packs/`, `src/modules/`, own and shared formats, saved detail names | The core never imports a module. A format's `kind` and a review topic's ID never change, nor do the stored labels of saved details |
| Screens | A new page or screen, menu, search, first run, lists, saving on a screen, loading, phone keyboard, full screen | The page has one scrollbar. Loading shows a `Skeleton`, never a "Loading..." line |
| Look | A new page or screen, colors, sizes, corners, subject colors, the sheet character | Use only the tokens in `src/app/globals.css`. Aim for one main button per screen |

## Boundaries

- Never read or commit `.env` files. Only `.env.example` is tracked, with key names and no values (a test checks this).
- Never commit `seed/private.json`, `HANDOFF-STATUS.md`, real names, emails, grades or answers. The one real name allowed is the owner's copyright notice, in `LICENSE` and `README.md`.
- Never push to `main`. Open a PR. Changes to auth, the database, storage rules or CI are high risk and need a full review by the owner.
- Name branches `<type>/<short-slug>` with a Conventional Commits type, for example `feat/exam-countdown`. Never start one with `claude/` or another tool name, also in a cloud session that suggests one.

## Verification

- Before handing off: `npm run lint && npm run test:run && npm run build`
- After a change to a screen, sign-in or saving: `npm run test:e2e` too.
- CI (`.github/workflows/ci.yml`) runs lint, tests, build and the browser tests on every PR push and on pushes to `main`. A new push to a PR cancels its older run.
- Review rules (what to flag, how serious it is, what to skip): `REVIEW.md`

## References

- How each part works, and its rules: `docs/architecture.md`
- Format rules for every starting template: `docs/formats.md`
- Where the starter formats and the review topics come from: `docs/sources.md`
