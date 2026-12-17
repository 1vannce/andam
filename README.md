# Andam

A private study and work app. Andam is Bisaya for "ready".

Save the format rules of a task once as a template, fill it in, and copy one ready prompt into any AI chat.

What works now:

- **Home:** pick a template, type the task, and tap "Copy prompt". Then paste it into any AI chat.
- **Spaces:** one for each thing you work on. Archive and restore them.
- **Tasks:** a simple list with due dates.
- **Settings:** four themes (light, dark or follow the device), install help and sign-out.

What you type into a template stays in that browser only. It is removed when you clear it or sign out.

## Run it

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill it in, then open http://localhost:3000. Only emails in `ALLOWED_EMAILS` can sign in, and an empty list lets nobody in.

In Supabase, go to Authentication > URL Configuration and add `http://localhost:3000/auth/callback` to the redirect URLs. Add the same path for each deployed address.

## Install it on a phone

- **iPhone:** open it in Safari, tap Share, then Add to Home Screen.
- **Android:** open it in Chrome, tap the three dots, then Install app or Add to Home screen.

The phone needs an https address, so this works on a deployed copy. There is no service worker, so nothing private is cached, and the app needs a connection.

## Database

These commands use `DATABASE_URL` from `.env.local`, so they change the real database.

```bash
npm run db:migrate
npm run db:seed
```

- **Migrate** applies the files in `drizzle/`. After a change to `src/db/schema.ts`, run `npm run db:generate` to make a new file.
- **Seed** reads `seed/private.json`, or the made-up `seed/example.json` if there is no private file. To make yours, copy the example and edit it. Git ignores `seed/private.json`.
- The seed stores each person's data by email. They get it the first time they sign in. Running it again updates data that nobody has claimed yet.
- For someone who already claimed their data, the seed only adds the templates in `seed/templates.json` whose `kind` they do not have. It never changes or removes what they have. If they delete one of these templates, the next seed adds it again.

### Uploaded files

The migrations also make a private Storage bucket named `uploads`: 25 MB per file, and only images, PDF, Word and PowerPoint. Its rules are in `drizzle/0004_uploads.sql`. Each user reaches only the folder named with their own user ID, and only if the app made a profile for them.

### Remove someone

1. Take their email out of `ALLOWED_EMAILS`. The app stops letting them in.
2. Delete their row in `profiles`. Until then they can still reach their own folder by calling Storage directly, past the app.

To remove their data too, delete their files in Storage, then their user in Authentication. That also deletes all their rows.

## Back up the data

Supabase Free has no automatic backups, so run this often:

```bash
npm run db:export
```

It saves every row to `andam-exports` in your home folder, in a new file named with the date and time (UTC). The file holds private data, so keep it out of any repo. It does not include the files in Storage.

## Check it

```bash
npm run lint
npm run test:run
npm run build
```

The database tests run on a throwaway in-memory database, never on the hosted one.
