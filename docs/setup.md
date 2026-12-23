# Maintainer notes

For the owner of Andam: how to run it, and how to look after its database, people, built-in AI and backups. Nobody else may run or deploy it without written permission. See [LICENSE](../LICENSE).

## Run it

It needs Node 24 and a Supabase project with Google sign-in. For a new database, run `npm run db:migrate` first (see [Database](#database)).

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill it in, then open http://localhost:3000. Only emails in `ALLOWED_EMAILS`, people who joined with an invite code, and people with an open place (off by default), can sign in.

Set `CONTACT_EMAIL` to the address people can write to. The privacy page shows it to everyone. With none set, the app still works, but Report a problem is hidden.

In Supabase, go to Authentication > URL Configuration and add `http://localhost:3000/auth/callback` to the redirect URLs. Add the same path for each deployed address.

## Install it on a phone

- **iPhone.** Open it in Safari, tap Share, then Add to Home Screen.
- **Android.** Open it in Chrome, tap the three dots, then Install app or Add to Home screen.

The phone needs an https address, so this works on a deployed copy. There is no service worker, so nothing private is cached, and the app needs a connection.

## Database

These commands use `DATABASE_URL` from `.env.local`, so they change the real database.

```bash
npm run db:migrate
npm run db:seed
```

- **Migrate** applies the files in `drizzle/`. After a change to `src/db/schema.ts`, run `npm run db:generate` to make a new file.
- **Seed** reads `seed/private.json`, or the made-up `seed/example.json` if there is no private file. To make yours, copy the example and edit it. Git ignores `seed/private.json`.
- Each person gets the core pack and the course packs named in their `packs`, such as `"packs": ["it"]`. With no `packs`, they get Education. The IDs are in `seed/packs/`.
- The seed stores each person's data by email. They get it the first time they sign in. Running it again updates data that nobody has claimed yet.
- For someone who already claimed their data, the seed only adds the formats of their packs whose `kind` they do not have. It never changes or removes what they have. If they delete one of these templates, the next seed adds it again.

## Invite people

An invite code lets in people who are not in `ALLOWED_EMAILS`, one seat each. They open "I have an invite code" on the sign-in page, type it, and continue with Google. They need it only once.

```bash
npm run invite -- --seats 10 --course it   # a new code, for people in one course
npm run invite -- --seats 5                # a new code, and each person picks a course
npm run invite                             # every code, with the seats used
npm run invite -- --close ABCDE-FGHJK      # nobody new can join with it
```

The course IDs are in `seed/packs/`. Closing a code does not shut out people who already joined. The seed does not reach people who joined with a code: when a pack grows, they get its new formats by saving their course again in Settings.

## Open sign-up

Off by default. `OPEN_PLACES=20` lets the next 20 people join with no invite code, 20 in all and not 20 a day. After that, new people wait in line, and see so on the sign-in page. Raise the number, and the ones who waited longest get a place the next time anyone new signs in. Lowering it, or taking it out, keeps everyone who is in. Andam sends no emails, so people check by signing in again.

Before you turn it on:

- Decide on users under 18. Only the built-in AI asks: one tick for 18 or older, which nobody checks. The rest of the app does not ask for an age.
- Check the storage. Each person may use 30 MB, and the free plan of Supabase has 1 GB for everyone, so about 30 people can fill it.
- Know that the 30 MB can be passed on purpose. Storage checks the room when an upload starts, not when the file arrives, so someone who starts many uploads at once can send up to 25 MB in each. Look at the storage in Supabase now and then. Closing this needs a server that holds the secret key of Supabase, which Andam does not have.
- Set `CONTACT_EMAIL`, since people you do not know need a way to reach you.
- Publish the Google sign-in app in Google Cloud. While it is in testing, only its test users can sign in.
- `AI_DAILY_TOTAL` is shared by everyone, so each person gets fewer answers a day.

To see the line, run this in the SQL Editor of Supabase:

```sql
select count(*) filter (where let_in_at is not null) as inside,
       count(*) filter (where let_in_at is null) as waiting
from open_places;
```

## Courses people ask for

Someone whose course is not on the list types its name. To see which pack to make next:

```bash
npm run courses     # how many people typed each course, and how many asked for its formats
```

## What people use the built-in AI for

```bash
npm run ai-use      # answers for each action, in the last 7 days and since the start
```

It counts only, and shows nobody's name. Answers from before the action was kept are counted together. When an account is deleted, only its answers of the last two days stay in the count.

## Uploaded files

The migrations also make a private Storage bucket named `uploads`: 25 MB per file, and only images, PDF, Word and PowerPoint. Its rules are in `drizzle/0004_uploads.sql`. Each user reaches only the folder named with their own user ID, and only if the app made a profile for them.

The browser sends a file straight to Storage, then the app saves its row in `items`. When that fails halfway, the app deletes the file. If even that fails, such as when the phone goes offline, the file is deleted at that user's next upload that starts an hour or more later. So do not put files in the bucket by hand. A file with no row is deleted the same way.

Each person's files may take 30 MB together. To give one person another limit, after their first sign-in:

```bash
npm run limit -- --email name@example.com --mb 300   # up to 1000
npm run limit -- --email name@example.com --usual    # back to 30 MB
npm run limit                                        # how many people have their own limit
```

The free Supabase plan holds 1 GB for everyone together, so keep the sum of the limits under that. Someone over a lowered limit keeps their files, and cannot add more until they are under it.

A file opens through a private link that works for 5 minutes.

## Google Drive

"Add from Google Drive" keeps a link to a file and copies nothing. It shows only when all three values below are set. In the Google Cloud project that sign-in uses:

1. In APIs & Services > Library, turn on the Google Drive API and the Google Picker API.
2. In the consent screen's data access, add the scope `https://www.googleapis.com/auth/drive.file` and no other Drive scope.
3. In the web client that sign-in uses, add the site's address and `http://localhost:3000` to the authorized JavaScript origins. Its ID is `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
4. Make an API key. Limit it to those two websites and to the Google Picker API. It is `NEXT_PUBLIC_GOOGLE_API_KEY`.
5. The project number is on the Google Cloud dashboard. It is `NEXT_PUBLIC_GOOGLE_PROJECT_NUMBER`.

The three reach the browser and are put in when the app is built, so deploy again after setting them. The tests stand in for Google, so try the real picker on a phone and a laptop after set-up.

## Remove someone

1. Take their email out of `ALLOWED_EMAILS`. If they joined with an invite code, close the code, then delete their row in `invite_uses`. While open sign-up is on, or was, also block them, whichever way they joined, or they can sign in again and take an open place. In the SQL Editor of Supabase, with their ID from Authentication:

   ```sql
   insert into open_places (owner_id, blocked) values ('their-user-id', true)
   on conflict (owner_id) do update set blocked = true;
   ```

   The app stops letting them in. Deleting their user also deletes this block, and another Google account is a new person.
2. Delete their row in `profiles`. Until then they can still reach their own folder by calling Storage directly, past the app.

They can do this themselves: Settings, "Delete my account" deletes their files, account and rows, their `starter_data` row too. Steps 1 and 4 below are still yours then.

To remove their data yourself:

1. Take them out of `seed/private.json`, if they are in it. Otherwise the next `npm run db:seed` puts their email, name and subjects back.
2. Delete their files in Storage, then their user in Authentication. That deletes all their rows but one.
3. Delete their row in `starter_data` by hand, if the seed had data for them.
4. Delete older copies that hold their data: files in `andam-exports`, and any copy of the `uploads` bucket you downloaded.

## Built-in AI

Set these in `.env.local`, and in Vercel for the deployed app:

- `GROQ_API_KEY`: from the Groq console. Empty turns it off.
- `AI_DAILY_LIMIT`: the most answers one user may get a day, counted in the `ai_requests` table. `0` turns it off. Empty means 20.
- `AI_DAILY_TOTAL`: answers the whole app may give a day. `0` turns it off. Empty means 50. Groq's [limits page](https://console.groq.com/docs/rate-limits) lists 200,000 tokens a day for the default model, and a full answer takes about 3,500, so about 57 fit. Both are estimates: check the limits page of your own account. It is split among the people who used it in the last 7 days: each gets at least 3 and at most `AI_DAILY_LIMIT`, until the total is used up. Both take a whole number from 0 to 1000, and anything else counts as empty.
- `AI_MODEL` and `AI_TIME_ZONE`: optional. Empty means `openai/gpt-oss-120b` and `Asia/Manila`.

In Groq, turn on Zero Data Retention in Settings > Data Controls. The code that talks to Groq is in `src/lib/ai/`, behind one small interface, so another service can take its place.

## Back up the data

Supabase Free has no automatic backups, so run this often:

```bash
npm run db:export
```

It saves every row to `andam-exports` in your home folder, in a new file named with the date and time in UTC. The file holds private data, so keep it out of any repo. **It saves rows, not uploaded files.** To back those up, download the `uploads` bucket in Supabase.

## Check it

```bash
npm run lint
npm run test:run
npm run build
npm run test:e2e
```

The last one opens the app in a real browser, with made-up people. See [e2e/README.md](../e2e/README.md).

The database tests run on a throwaway in-memory database, never on the hosted one.
