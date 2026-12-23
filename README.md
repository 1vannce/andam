# Andam

Save a task's format rules once, then get one ready prompt for any AI chat. Andam is Bisaya for "ready".

<p align="center">
  <img src="docs/images/phone-home.png" width="30%" alt="Home on a phone: today's classes and the button to pick a format">
  <img src="docs/images/phone-format.png" width="30%" alt="The lab worksheet format on a phone, with the task typed in and a Copy prompt button">
  <img src="docs/images/phone-saved-work.png" width="30%" alt="Saved notes on a phone, with a drawn formula and Word and PDF buttons">
</p>

The same app on a laptop and a tablet:

<p align="center">
  <img src="docs/images/laptop-home.png" width="66%" alt="Home on a laptop, with a side menu and two columns">
  <img src="docs/images/tablet-home.png" width="28%" alt="Home on a tablet, with a narrow side menu">
</p>

## The problem

School tasks such as lab worksheets and lesson plans have strict format rules. A new AI chat may not know them, so a student has to give them again. Andam is a private app for students that keeps the rules, so they type only the task.

## Key features

- **Formats.** 40 starting formats, such as a lab worksheet, a lesson plan and a quiz, plus 13 for the job after school, and you can make your own.
- **One prompt.** Copy it into any AI chat, share it with your files, or get a draft from the built-in AI.
- **Saved work.** Paste the answer back, then download it as Word or PDF, with formulas drawn as real math.
- **Study.** Your notes, files, flashcards and quizzes by subject. Flip through the cards and answer the quizzes in the app.
- **Study load reader.** Reads a class schedule from a PDF or photos on your device and makes your subjects.

## Tech stack

- **App.** Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn on Base UI
- **Data.** Supabase (Postgres, Auth, Storage), Drizzle, Zod
- **AI.** Groq, optional
- **Tests.** Vitest, PGlite, Playwright, GitHub Actions

## Engineering highlights

- **Row level security.** Every table has it on. Pages and actions use [one function](src/db/index.ts) to reach a user's rows, and it takes the user from the session.
- **One access check.** [`checkAccess`](src/lib/access.ts) alone decides who gets in. It runs before every page that is not public, and protected pages and actions check again.
- **Invite seat locking.** Joining [locks the invite code's row](src/db/invites.ts) before it counts the seats, so two people cannot both take the last one.
- **Tests and CI.** Over 1,500 unit and database tests. [CI](.github/workflows/ci.yml) runs lint, tests and a build on every pull request, and browser tests at phone and laptop sizes.

## Full docs

- [All features](docs/features.md)
- [Maintainer notes](docs/setup.md): [database](docs/setup.md#database), [invite people](docs/setup.md#invite-people), [remove someone](docs/setup.md#remove-someone), [built-in AI](docs/setup.md#built-in-ai) and [backups](docs/setup.md#back-up-the-data)
- [Format rules](docs/formats.md)
- [Browser tests](e2e/README.md)

## License

Copyright (c) 2026 Ivan Rey Tagalicud. All rights reserved. The code is public to read, not to reuse: do not copy, run, publish or deploy it without written permission. See [LICENSE](LICENSE).
