import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

type Props = PageProps<"/spaces/[spaceId]/together">;

// An old address. "Put together" is now "Download several", with the subject's works picked.
export default function TogetherPage({ params }: Props) {
  return (
    <Suspense>
      <Lead params={params} />
    </Suspense>
  );
}

async function Lead({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).spaceId);
  if (!id.success) notFound();
  redirect(`/items/download?space=${id.data}`);
  // For the type of a component.
  return null;
}
