# Browser tests

Playwright opens the real app, as a production build, on a phone and a laptop screen.

```bash
npx playwright install chromium   # once
npm run test:e2e
npx playwright test e2e/lists.spec.ts --project=phone   # one file, one screen
npx playwright show-report                              # what failed, with pictures
```

Two runs at the same time, such as in two worktrees, need their own ports: `E2E_PORT_OFFSET=10 npm run test:e2e`. Offsets 10 apart never meet.

## Pictures of the screens

`npm run look` opens the app with sample data and saves a picture of each page to `look/`, which git ignores and each run clears. Use it for a look check instead of writing a new script. It checks nothing by itself: open the pictures.

```bash
npm run look                                             # main pages, 4 widths, pink light, English
LOOK_PAGES=home,tasks LOOK_WIDTHS=375 npm run look
LOOK_THEMES=all LOOK_MODES=light,dark LOOK_LANGUAGES=all LOOK_MOTION=reduce npm run look
LOOK_CONTRAST=more LOOK_WIDTHS=200,375 npm run look      # more contrast, and a phone zoomed in
```

`subject` is the page of a subject with a class, saved work and a task. `LOOK_OPEN=1` opens every closed part of a page first.

Edit `e2e/pages.look.ts` for a state it does not reach, and leave that edit out of the commit.

## Never the hosted Supabase

`backend.ts` stands in for it: an in-memory database with the real migrations, and a small Auth and Storage server. `playwright.config.ts` points the app at them, and those values win over `.env.local`. The app has no test mode: sign-in, the allowlist and row level security all run as they do live.

The run leaves a build in `.next` that points at the test servers. Run `npm run build` again before `npm run start`.

## Writing a test

- Ask for `home` to get a page that is signed in as a new person. Use `nextStudent` and `signIn` for a first visit or a second person.
- Every test has its own person, so tests run side by side and never clean up.
- Use only made-up data.

## Not covered, check by hand

- Google's own sign-in pages
- The real Supabase Storage. `backend.ts` has a small stand-in with the real rules of the bucket, which are also tested in `src/db/uploads.test.ts`
- Installing the app on a phone, and Safari (these tests use Chromium only)
