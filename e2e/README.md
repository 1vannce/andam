# Browser tests

Playwright opens the real app, as a production build, on a phone and a laptop screen.

```bash
npx playwright install chromium   # once
npm run test:e2e
npx playwright test e2e/lists.spec.ts --project=phone   # one file, one screen
npx playwright show-report                              # what failed, with pictures
```

## Never the hosted Supabase

`backend.ts` stands in for it: an in-memory database with the real migrations, and a small Auth server. `playwright.config.ts` points the app at them, and those values win over `.env.local`. The app has no test mode: sign-in, the allowlist and row level security all run as they do live.

The run leaves a build in `.next` that points at the test servers. Run `npm run build` again before `npm run start`.

## Writing a test

- Ask for `home` to get a page that is signed in as a new person. Use `nextStudent` and `signIn` for a first visit or a second person.
- Every test has its own person, so tests run side by side and never clean up.
- Use only made-up data.

## Not covered, check by hand

- Google's own sign-in pages
- File uploads and opening files, since Storage is not part of the test servers. The bucket's rules are tested in `src/db/uploads.test.ts`
- Installing the app on a phone, and Safari (these tests use Chromium only)
