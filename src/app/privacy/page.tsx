import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { Bone, Skeleton } from "@/components/skeleton";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { contactEmail } from "@/lib/contact";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Privacy" };

// Change this with every change to the text below.
const LAST_CHANGED = "December 24, 2026";

// Public, so it reads no session and no user's rows. In plain English, like the sign-in
// page. Every line says what the code does today: a change to what Andam keeps, sends or
// deletes changes this page in the same PR.
export default function PrivacyPage() {
  return (
    <main lang="en" className="mx-auto w-full max-w-xl flex-1 space-y-8 px-4 py-12">
      <div className="space-y-2">
        <BackLink href="/">Back to Andam</BackLink>
        <PageTitle>Privacy</PageTitle>
        <p className="text-muted-foreground">
          What Andam keeps about you, who else handles it, and how to have it deleted. Last
          changed on {LAST_CHANGED}.
        </p>
      </div>

      <Part title="What Andam keeps">
        <ul className={LIST}>
          <li>
            The basic profile Google sends when you sign in, such as your name, your email
            address and a link to your profile picture.
          </li>
          <li>Sign-in records, such as when you last signed in.</li>
          <li>Your course, your look and your language.</li>
          <li>Your subjects, with their colors and class times, and your tasks.</li>
          <li>Your formats, with the changes you make to them.</li>
          <li>How much storage your files may use, if it is not the usual 30 MB.</li>
          <li>
            Your saved work and the notes you write in Andam, with their titles, photo captions
            and the saved details they were made with. For each, also the exam topics you tick
            and whether you marked it as one of your best.
          </li>
          <li>
            Your saved details, such as the name, section and school printed on your papers.
          </li>
          <li>The files and photos you upload to a subject.</li>
          <li>
            The study sets you make: the name, the subject, the day of the exam and which of your
            notes, files, flashcards and quizzes are in each.
          </li>
          <li>
            For a file you add from Google Drive: a link to it, its name and its type. The file
            itself stays in your Drive.
          </li>
          <li>
            Formats you share by a code: a copy of the formats you pick, the name you give them
            and how many people joined.
          </li>
          <li>When you asked for formats for a course that is not on the list.</li>
          <li>
            When you used the built-in AI, to keep to the daily limits, and what each time was
            for: a draft, a format, flashcards or a quiz. The maker of Andam counts these, with no
            names, to see what people use.
          </li>
          <li>The invite code you joined with, if you used one.</li>
          <li>
            If you signed in with no invite code while Andam was open to new people: when you got in
            line, and when you got a place.
          </li>
          <li>
            If the maker of Andam set up your account before you first signed in: the email
            address, name, subjects, look and welcome message they typed for you.
          </li>
        </ul>
        <p>
          If you sign in with Google but do not have access to Andam, you are signed out again.
          Your basic Google profile, your sign-in record and your place in line, if you have one,
          still stay, and you can ask to have them deleted.
        </p>
      </Part>

      <Part title="What Andam does not keep">
        <p>
          When you set up from a study load, or fill your details from a file, your own device
          reads the file or photos. They are not uploaded. Only the rows you keep and the
          details you tick are saved. The student ID and the fees on a study load are never
          saved.
        </p>
      </Part>

      <Part title="What stays on your device">
        <ul className={LIST}>
          <li>
            The task you type into a format, an answer you have not saved yet, a new note you
            have not saved yet, a new format you have not saved yet, the teacher&apos;s instructions
            and the AI&apos;s answer you are making a format from, changes to saved work or a note
            that you have not saved yet, the last three formats you opened, where you stopped in a study set, and your tick that says
            you are 18 or older. Signing out removes them from the device.
          </li>
          <li>
            Small things that make the app work: cookies for your sign-in, look and language, a
            cookie that holds an invite code for up to 10 minutes, and notes of the page tours
            you saw, the welcome message you closed and the paper size you picked. Some of these
            stay after you sign out.
          </li>
        </ul>
        <p>Andam has no ads and no tracking cookies.</p>
      </Part>

      <Part title="Who else handles it">
        <ul className={LIST}>
          <li>
            <strong className="font-semibold">Supabase</strong> holds the database, the uploaded
            files and the sign-in records. It sees your internet (IP) address when you sign in,
            and when you upload or open a file.
          </li>
          <li>
            <strong className="font-semibold">Vercel</strong> runs the site, so what you send to
            Andam and what it shows you passes through it. Like any web host, it sees your
            IP address. Files go straight between your device and Supabase.
          </li>
          <li>
            <strong className="font-semibold">Google</strong> signs you in. If you add a file from
            Google Drive, or send one to an AI app, your browser also talks to Google Drive.
            Google asks you first, and Andam reaches only the files you pick. The file goes from
            Google to your device, and Google&apos;s permission is not saved.
          </li>
          <li>
            <strong className="font-semibold">Groq</strong> runs the built-in AI. It gets text
            only when you use it.
          </li>
        </ul>
      </Part>

      <Part title="What the AI gets">
        <ul className={LIST}>
          <li>
            The built-in AI is for people 18 and older, since Groq asks for that. Andam asks you to
            tick a box before the first use, and does not check it. The tick goes to Andam with
            each use, but it is kept only on your device. The rest of Andam works without it.
          </li>
          <li>
            When you tap &quot;Get a draft&quot;, Groq gets the task you typed, the format with
            its parts and rules, the subject&apos;s name and the language for the answer. It does
            not get the notes and files you ticked.
          </li>
          <li>
            When you tap &quot;Make flashcards&quot; or &quot;Make a quiz&quot; on saved work or on
            a note you wrote, Groq gets its title and text, the Flashcards or Quiz format, the
            subject&apos;s name and the language. In a study set, it gets the titles and text of
            all the notes you ticked there.
          </li>
          <li>
            When you make a format from your teacher&apos;s instructions with &quot;Find the
            parts&quot;, Groq gets the text of the instructions as you left it in the box, never the
            file.
          </li>
          <li>
            Andam does not add your name, your email address or what is in your saved details,
            and it never sends Groq your files or photos. If you typed a name into the task, the
            format, the instructions, the saved work or the note, it goes along.
          </li>
          <li>
            Andam&apos;s Groq account has Zero Data Retention turned on. That is Groq&apos;s
            setting for not keeping the text it gets or the answers it gives.
          </li>
          <li>
            Share to AI app, Copy text only and Make one PDF do not use Groq. The notes you tick
            are part of the text. The files you tick go with the text when you share, go in the
            one PDF, or are left for you to attach. What you share, paste or attach goes to the AI
            app you pick, under that app&apos;s own rules.
          </li>
        </ul>
      </Part>

      <Part title="Who can see it">
        <p>
          Other people who use Andam cannot see your things. The one exception is a format you
          share by a code: anyone in Andam with the code sees its name, parts and rules, and the
          name you gave the code, but not who shared it. The maker of Andam runs the database
          and the file storage, so they are able to open what is in them.
        </p>
      </Part>

      <Part title="How long it stays">
        <p>
          Until it is deleted. You can delete your saved work, notes, files, tasks and the formats
          you made yourself in the app. A subject can be archived, which hides it but keeps it.
        </p>
        <p>
          To delete your whole account, open Settings, then &quot;Delete my account&quot;. Your
          files, your work, your profile and your sign-in record are deleted right away. Two things
          may stay. One is the times of your last AI answers and what kind each was, with nothing
          that says they were yours, to keep the daily total right. The other is Supabase&apos;s own log of sign-ins,
          which can hold your email address and IP address. If you cannot sign in, ask the maker of
          Andam. See Contact below.
        </p>
        <p>
          The maker may also hold backup copies of the database and of uploaded files, such as
          ones made before an update. Something you deleted can still be in an older copy.
        </p>
      </Part>

      <Part title="Contact">
        <Suspense
          fallback={
            <Skeleton>
              <Bone className="w-4/5" />
            </Skeleton>
          }
        >
          <Contact />
        </Suspense>
      </Part>
    </main>
  );
}

const LIST = "list-disc space-y-2 pl-6";

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-3">
    <h2 className="text-2xl font-semibold">{title}</h2>
    {children}
  </section>
);

async function Contact() {
  const email = await contactEmail();
  return email ? (
    <>
      <p>For a question, or if you cannot delete your account yourself, email the maker of Andam:</p>
      <a href={`mailto:${email}`} className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}>
        {email}
      </a>
    </>
  ) : (
    <p>
      For a question, or if you cannot delete your account yourself, ask the person who told you
      about Andam.
    </p>
  );
}
