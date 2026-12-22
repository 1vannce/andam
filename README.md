# Andam

A private study and work app. Andam is Bisaya for "ready".

Pick a format that holds a task's rules, fill it in, and send one ready prompt to any AI chat, such as ChatGPT, Gemini or Claude. In the code, a subject is a Space and a format is a template.

What works now:

- **Tabs.** A phone has five tabs at the bottom: Home, Subjects, Notes, Study and More. More opens Tasks, Formats, Saved work and Settings. A gear beside the logo opens Settings too. From 768 px a side menu shows them all in the same order.
- **Quick add.** On a phone, the round + on Home, Subjects, Notes, Study and Tasks starts a note, a format or a task.
- **Home.** Today's date, the next task due, today's classes, your subjects and your newest saved work.
- **Fill in a format.** Pick a format, choose a subject if you want, and type the task. Tap "Copy prompt" and paste it into an AI chat.
- **Send to AI.** When the subject has files, tick the ones to send. On a device that can share files, "Send to AI app" opens the Share menu with the prompt and the files, and you pick the AI app. It also copies the prompt, since some apps drop it. "Save as one PDF" joins the chosen photos and PDFs into one file that you attach in the chat yourself.
- **Formats.** Nineteen come with the app: lab worksheet, calculations, semi-detailed lesson plan, module, daily lesson plan (5E), lesson plan (ILAW), simple notes, letter, script, reviewer, quiz with answer key, flashcards, answer cleanup, teacher-made test, peer rating sheet, research outline, consent and permission letter, observation log and reflection journal. Simple notes turn a module, slides or notes you attach or paste into short notes with plain explanations, examples and a quick check. The Formats tab shows them all as papers. Their rules are in [docs/formats.md](docs/formats.md).
- **Modules.** The Formats page groups the formats by module: Study (simple notes, reviewer, quiz and flashcards), Writing (letter, script and answer cleanup), Teaching (teacher-made test), Group lead (peer rating sheet) and Research and field study (research outline, consent and permission letter, observation log and reflection journal), then the rest. Saved flashcards open as cards to flip, one at a time, and a saved quiz can be answered on the page and checked, with nothing saved.
- **Study from saved work.** With AI help on, saved notes or a reviewer get "Make flashcards" and "Make a quiz". The AI writes them from that text alone, with your own Flashcards or Quiz format, and they are saved as new work in the same subject. Each uses one of the day's AI answers. The Study page, linked from the Study group on Formats, lists every saved quiz and set of flashcards.
- **Blank parts.** The lab worksheet and the lesson plans mark the parts the AI does not write. Saved details, such as a header or "Prepared by", come from Settings. A subject's own details come first. Your own photos go in on the saved work page. The AI copies your own results, such as a data table, from a photo or file you attach, and you confirm them before you save.
- **Saved work.** Paste the AI's answer back and save it. Read, edit or delete it later, or download it as a Word or PDF file on A4 or Short paper, which is 8.5 by 11 inches. The page, the Word file and the PDF all show your saved details and photos. Parts marked `[BLANK: ...]` stay easy to see. A download changes only the layout, never the words.
- **Notes.** The Notes page lists the notes you wrote yourself, which are in Saved work too. "Write a note" there, on Home, Saved work or a subject's page opens a blank page for a note of your own, kept in a subject or in none. Buttons add bold, italic, headings, lists, checklists, quotes, links and formulas, and on a phone they sit on top of the keyboard. The note looks laid out while you type and is saved as Markdown text. It is listed with your saved work, and downloads and deletes the same way. On a format's page, tick a note under "Your notes" to put its text in the prompt.
- **Math.** The prompt asks the AI to write formulas in LaTeX between $ signs. Saved work draws them as real math on the page and in the PDF, and as pictures in Word. A formula that cannot be drawn shows as typed.
- **Put together.** On a subject's page with two or more saved works, "Put together" lets you tick works in the order they go and download them as one PDF or Word file, such as a group's parts. A line separates the works, and no words are added.
- **Photos.** In a part that holds your own photos, pick photos from the work's subject or upload new JPG, PNG or WebP files, and add captions. The work must be in a subject first.
- **Subjects.** Make one for each thing you work on, with its saved work, files, tasks and its own saved details. Archive and restore them. Each subject has one of eight colors, shown on its card and on its saved work. The icon comes from words in the name, such as DNA for Biology. A new subject gets a color no other subject uses yet, and you can change it on the subject's page. Buttons and links keep the theme's color.
- **Study load.** "Set up from your study load" on Subjects reads the study load in the browser, from the school portal's PDF or up to 3 photos, and lists each subject with its days, time and room. You check and fix every row, then Andam makes the subjects, or adds the schedule to one you already have. The file never leaves the device, and the student ID and fees on it are never kept. "Also fill your saved details" offers the name, program, section, school year and semester for Settings, and keeps only what you tick. Photos and scans are read on the device too. That takes longer, and the first one downloads the reader, about 5 MB. You can also paste the subject list.
- **Saved details from a file.** In Settings and on a subject's page, "Fill these from a file" reads a study load, or an old worksheet or lesson plan, from a PDF or photos, on the device. It lists what it found beside what is saved now, and saves only what you tick. The top and bottom lines of a page are offered as the letterhead and footer, unticked, since they are a guess.
- **Files.** Add photos, PDF, Word and PowerPoint files to a subject, up to 25 MB each.
- **Tasks.** Keep a simple list with due dates. Tick a task off when it is done.
- **Language.** The app's text comes in English, Bisaya or Tagalog. "Mix in a second language" changes only how the AI explains, such as Taglish, and never the buttons or menus. "Bisaya touches", on by default, keeps a few friendly Bisaya lines, such as "Andam na ka?" on Home. Turn it off to see them plainly in the app's language.
- **Full screen.** A button shows only the note while you write it, or only the text of any saved work while you read it. Back, Escape or the same button leaves it.
- **AI help.** On a format's page, "Write it here" asks a free AI (Groq) for the answer and puts it in the answer box to check and save. Andam builds the same prompt as "Copy prompt" on the server and sends it: the typed task, the format, the subject's name and the language, never files, photos or notes. Each user gets up to 20 answers a day by default, fewer when many people share the daily total of the app, and the page shows how many are left. With no `GROQ_API_KEY` it is off, and "Copy prompt" and "Send to AI" work as before.
- **Andam na!** A finished Word or PDF download, or a Send to AI where every picked file went, gets a short stamp. With reduced motion on, the stamp just shows.
- **Course.** Someone new picks their course at their first sign-in and gets its formats. If it is not listed, they type its name and get the formats that fit any course. Changing it in Settings adds formats and removes none.
- **Settings.** Pick one of four color themes, then light, dark or the same as the device. Settings also holds the language, the course, your saved details, the short guide, install help and sign-out.
- **Report a problem.** Settings, Help opens an email to the maker of Andam with the page's name filled in, and shows the address with a Copy button. Nothing is saved in Andam.
- **Privacy.** `/privacy` says what Andam keeps, who else handles it and how to have it deleted. It opens without signing in.
- **Edit a format.** "Edit this format" on a format's page changes its name, what each part asks the AI to write, and its rules. The parts, their order and what is left blank stay the same. An edited format says so, and "Reset to the original" puts back the starting format. One version of a format is used for every subject.
- **Make your own format.** "Make your own format" on Formats starts from a blank page or a copy of one of your formats. Name it, list its parts in order, and say who fills each one: the AI, your own data copied exactly, or your photos. Your own formats come first on Formats, and "Edit this format" changes all of one or deletes it. Work saved with it stays.

What you type into a template, and an answer or a new note you have not saved yet, stay in that browser only. They are removed when you clear them, save the answer or sign out.

## Run it

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill it in, then open http://localhost:3000. Only emails in `ALLOWED_EMAILS`, and people who joined with an invite code, can sign in.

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

### Invite people

An invite code lets in people who are not in `ALLOWED_EMAILS`, one seat each. They open "I have an invite code" on the sign-in page, type it, and continue with Google. They need it only once.

```bash
npm run invite -- --seats 10 --course it   # a new code, for people in one course
npm run invite -- --seats 5                # a new code, and each person picks a course
npm run invite                             # every code, with the seats used
npm run invite -- --close ABCDE-FGHJK      # nobody new can join with it
```

The course IDs are in `seed/packs/`. Closing a code does not shut out people who already joined. The seed does not reach people who joined with a code: when a pack grows, they get its new formats by saving their course again in Settings.

### Uploaded files

The migrations also make a private Storage bucket named `uploads`: 25 MB per file, and only images, PDF, Word and PowerPoint. Its rules are in `drizzle/0004_uploads.sql`. Each user reaches only the folder named with their own user ID, and only if the app made a profile for them.

The browser sends a file straight to Storage, then the app saves its row in `items`. When that fails halfway, the app deletes the file. If even that fails, such as when the phone goes offline, the file is deleted at that user's next upload that starts an hour or more later. So do not put files in the bucket by hand. A file with no row is deleted the same way.

A file opens through a private link that works for 5 minutes.

### Remove someone

1. Take their email out of `ALLOWED_EMAILS`. If they joined with an invite code, close the code, then delete their row in `invite_uses`. The app stops letting them in.
2. Delete their row in `profiles`. Until then they can still reach their own folder by calling Storage directly, past the app.

To remove their data too:

1. Take them out of `seed/private.json`, if they are in it. Otherwise the next `npm run db:seed` puts their email, name and subjects back.
2. Delete their files in Storage, then their user in Authentication. That deletes all their rows but one.
3. Delete their row in `starter_data` by hand, if the seed had data for them.
4. Delete older copies that hold their data: files in `andam-exports`, and any copy of the `uploads` bucket you downloaded.

## AI help

Set these in `.env.local`, and in Vercel for the deployed app:

- `GROQ_API_KEY`: from the Groq console. Empty turns AI help off.
- `AI_DAILY_LIMIT`: the most answers one user may get a day, counted in the `ai_requests` table. `0` turns AI help off. Empty means 20.
- `AI_DAILY_TOTAL`: answers the whole app may give a day. `0` turns AI help off. Empty means 100, about what Groq's free plan allows. It is split among the people who used AI help in the last 7 days: each gets at least 3 and at most `AI_DAILY_LIMIT`, until the total is used up. Both take a whole number from 0 to 1000, and anything else counts as empty.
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

The last one opens the app in a real browser, with made-up people. See [e2e/README.md](e2e/README.md).

The database tests run on a throwaway in-memory database, never on the hosted one.

## License

Copyright (c) 2026 Ivan Rey Tagalicud. All rights reserved. The code is public to read, not to reuse: do not copy, run, publish or deploy it without written permission. See [LICENSE](LICENSE).
