import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { requireUser } from "@/lib/session";

// Placeholder until the first real screen. It shows who is signed in.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Andam</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <SignedIn />
      </Suspense>
    </main>
  );
}

async function SignedIn() {
  const user = await requireUser();
  const profile = await queryAsUser((tx) => tx.query.profiles.findFirst());
  return (
    <>
      <p className="text-muted-foreground">
        Signed in as {profile?.name ? `${profile.name} (${user.email})` : user.email}
      </p>
      <form action={signOut}>
        <Button type="submit" variant="outline" className="h-11 px-5">
          Sign out
        </Button>
      </form>
    </>
  );
}
