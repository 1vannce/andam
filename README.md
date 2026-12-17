# Andam

A private study and work app. Andam is Bisaya for "ready".

Save the format rules of a task once as a template, fill it in, and copy one ready prompt into any AI chat.

Status: foundation. You can sign in with Google, and your starter data is waiting. The real screens come next.

## Run it

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill it in, then open http://localhost:3000. Only emails in `ALLOWED_EMAILS` can sign in, and an empty list lets nobody in.

In Supabase, go to Authentication > URL Configuration and add `http://localhost:3000/auth/callback` to the redirect URLs. Add the same path for each deployed address.

## Database

These commands use `DATABASE_URL` from `.env.local`, so they change the real database.

```bash
npm run db:migrate
npm run db:seed
```

- **Migrate** applies the files in `drizzle/`. After a change to `src/db/schema.ts`, run `npm run db:generate` to make a new file.
- **Seed** reads `seed/private.json`, or the made-up `seed/example.json` if there is no private file. To make yours, copy the example and edit it. Git ignores `seed/private.json`.
- The seed stores each person's data by email. They get it the first time they sign in. Running it again updates data that nobody has claimed yet and leaves claimed data alone.

## Back up the data

Supabase Free has no automatic backups, so run this often:

```bash
npm run db:export
```

It saves every row to `andam-exports` in your home folder, in a new file named with the date and time (UTC). The file holds private data, so keep it out of any repo.

## Check it

```bash
npm run lint
npm run test:run
npm run build
```

The database tests run on a throwaway in-memory database, never on the hosted one.
