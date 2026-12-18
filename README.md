# Andam

A private study and work app. Andam is Bisaya for "ready".

Pick a template that holds a task's format rules, fill it in, and send one ready prompt to any AI chat, such as ChatGPT, Gemini or Claude.

What works now:

- **Home.** Pick a template, choose a Space if you want, and type the task. Tap "Copy prompt" and paste it into an AI chat.
- **Send to AI.** When the Space has files, tick the ones to send. On a device that can share files, "Send to AI app" opens the Share menu with the prompt and the files, and you pick the AI app. It also copies the prompt, since some apps drop it. "Save as one PDF" joins the chosen photos and PDFs into one file that you attach in the chat yourself.
- **Templates.** Five come with the app: lab worksheet, calculations, semi-detailed lesson plan, module and daily lesson plan (5E). Their rules are in [docs/formats.md](docs/formats.md).
- **Blank parts.** The lab worksheet and both lesson plans mark the parts the AI does not write. Saved details, such as a header or "Prepared by", come from Settings. A Space's own details come first. Your own photos go in on the saved work page. The AI copies your own results, such as a data table, from a photo or file you attach, and you confirm them before you save.
- **Saved work.** Paste the AI's answer back and save it. Read, edit or delete it later, or download it as a Word or PDF file on A4 or Short paper, which is 8.5 by 11 inches. The page, the Word file and the PDF all show your saved details and photos. Parts marked `[BLANK: ...]` stay easy to see. A download changes only the layout, never the words.
- **Photos.** In a part that holds your own photos, pick photos from the work's Space or upload new JPG, PNG or WebP files, and add captions. The work must be in a Space first.
- **Spaces.** Make one for each thing you work on, with its saved work, files, tasks and its own saved details. Archive and restore them.
- **Files.** Add photos, PDF, Word and PowerPoint files to a Space, up to 25 MB each.
- **Tasks.** Keep a simple list with due dates.
- **Settings.** Pick one of four color themes, then light, dark or the same as the device. Settings also holds your saved details, the short guide, install help and sign-out.

Not built yet: showing math written in LaTeX as equations, simple notes, and an ILAW lesson plan template.

What you type into a template, and an answer you have not saved yet, stay in that browser only. They are removed when you clear them, save the answer or sign out.

## Run it

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill it in, then open http://localhost:3000. Only emails in `ALLOWED_EMAILS` can sign in, and an empty list lets nobody in.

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
- The seed stores each person's data by email. They get it the first time they sign in. Running it again updates data that nobody has claimed yet.
- For someone who already claimed their data, the seed only adds the templates in `seed/templates.json` whose `kind` they do not have. It never changes or removes what they have. If they delete one of these templates, the next seed adds it again.

### Uploaded files

The migrations also make a private Storage bucket named `uploads`: 25 MB per file, and only images, PDF, Word and PowerPoint. Its rules are in `drizzle/0004_uploads.sql`. Each user reaches only the folder named with their own user ID, and only if the app made a profile for them.

The browser sends a file straight to Storage, then the app saves its row in `items`. When that fails halfway, the app deletes the file. If even that fails, such as when the phone goes offline, the file is deleted at that user's next upload that starts an hour or more later. So do not put files in the bucket by hand. A file with no row is deleted the same way.

A file opens through a private link that works for 5 minutes.

### Remove someone

1. Take their email out of `ALLOWED_EMAILS`. The app stops letting them in.
2. Delete their row in `profiles`. Until then they can still reach their own folder by calling Storage directly, past the app.

To remove their data too, delete their files in Storage, then their user in Authentication. That also deletes all their rows.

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

The last one opens the app in a real browser, with made-up people. See [e2e/README.md](e2e/README.md).

The database tests run on a throwaway in-memory database, never on the hosted one.
