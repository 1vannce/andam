import { Suspense } from "react";
import { signIn } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Andam</h1>
      <Suspense>
        <SignInError searchParams={searchParams} />
      </Suspense>
      <form action={signIn}>
        <Button type="submit" className="h-11 px-5">
          Continue with Google
        </Button>
      </form>
    </main>
  );
}

async function SignInError({
  searchParams,
}: Pick<PageProps<"/sign-in">, "searchParams">) {
  if (!(await searchParams).error) return null;
  return <p role="alert">Sign-in did not finish. Please try again.</p>;
}
