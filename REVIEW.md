# Review instructions

Review rules only. Project context and the reasons are in [`AGENTS.md`](./AGENTS.md), and in
[`docs/architecture.md`](./docs/architecture.md) for each part: read the sections the diff touches.
Reviews read this file from `main`, so a change to it applies after it merges.

## What Important means here

Reserve Important for findings that would break behavior, leak data, or are hard
to undo. That includes:

- A way past the allowlist, or a page, action or route that reads or changes user
  data without `queryAsUser`, `changeAsUser` or `requireUser`
- One user reaching another user's rows or files
- Saved work or an upload that is lost, or words added to, changed in or dropped
  from it on the page, in Word or in the PDF
- Lab data, observations or results made up by the app, instead of a marked blank
- A real name, email, subject, message, grade or answer in the code, tests, example
  seed or docs. The owner's copyright notice in `LICENSE` and `README.md` is the one
  exception
- A secret or server-only value that reaches the browser, a log or git
- A migration that loses data, or fails on a database that already has rows

Style, naming and refactoring suggestions are Nit at most.

## Cap the nits

Report at most five Nits per review.

## Do not report

- Anything CI already enforces: `npm run lint`, `npm run test:run`, `npm run build`,
  `npm run test:e2e`
- Style in generated files: `package-lock.json`, `drizzle/meta/` and generated
  `drizzle/*.sql`. Still flag destructive SQL (see Always check)
- Style in shadcn components under `src/components/ui/`
- The Next.js blocks at the top of `AGENTS.md`, which `next dev` writes
- `src/lib/fake-auth.ts` and `src/db/test-db.ts` for standing in for Supabase. Flag
  them only if app code imports them

## Always check

Access and data:

- The user ID comes from the session, never from input
- The plain database connection, which skips row level security, is used only in
  `src/db/` and `scripts/`. `src/db/index.ts` offers app code ten ways in:
  `queryAsUser`; `prepareAccount`, `joinWithCode` and `joinOpenly` for the sign-in callback;
  `readClassPack` and `countClassPackJoin`, which need a whole class pack code; and three for the daily AI limit: `aiShare` and `takeAiTurn`, which count everyone's turns and
  give back numbers only, never whose they are, and `releaseAiTurn`, which gives one back.
  The last is `deleteOwnAccount`, which deletes the account of the session. `src/db/joined.ts`
  has one more, `hasJoined`, for `checkAccess` only. Flag any new one
- Only `checkAccess` decides who gets in, and it never trusts `user_metadata` or
  `user.email`
- A new public path in `src/proxy.ts` is an exact path, holds no user data, and the
  PR says why it must be public
- A change to what is kept, sent to another service, kept on the device or deleted also
  changes `src/app/privacy/page.tsx`, and every line there is still true
- Input to actions and routes is checked with Zod on the server
- A new table has an `owner_id`, `ownerPolicies`, a migration that revokes
  everything and then grants only what is needed, and a case in
  `src/db/as-user.test.ts`
- Nothing grants `authenticated` insert on `profiles`, which the storage rules rely on, or on
  `ai_requests`, or a user could use up everyone's AI answers
- Migration SQL is safe with data in place: flag `DROP`, a column type change, a
  rename written as drop and add, or `NOT NULL` without a default
- A new table with an `owner_id` cascades when the account is deleted, and has a row in `fill`
  in `src/db/delete-account.test.ts`
- `drizzle/meta/` is not edited by hand

Class packs:

- What is behind a code is only formats, and never says who shared it
- Formats from a code are checked with `ownFormatSchema` and shown before they are added

Files and saved work:

- Nobody can read or change a storage limit but their own through `upload_limit`, and the
  bucket's insert and update rules both ask for room
- The bucket stays private, and files open only through short signed links made
  after the row is read as the user
- An uploaded file and its `items` row are saved and deleted together, with the
  helpers in `src/lib/uploads.ts`
- Google Drive: the only permission asked for is `drive.file`, Google's token stays in the
  browser's memory (`src/lib/drive-pass.ts`), and Google's scripts load only after a tap
- A change to `src/lib/document.ts` or the exports has a test that every word stays

Browser and privacy:

- Caught errors are logged only through `describeError`
- Private text kept in the browser goes through `src/lib/device-store.ts` and is
  removed by `clearDrafts`
- A short-lived message is reset when its page is hidden, since Next.js keeps
  visited pages mounted
- A new screen works on a phone and at 768, 1024 and 1440 px, and a new effect has
  a reduced-motion version

Tests:

- A behavior change comes with a test where the area already has tests
- Nothing in a test or CI can reach the hosted database or Storage
