import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { queryAsUser } from "@/db";
import { items } from "@/db/schema";
import { downloadName, opensInBrowser } from "@/lib/files";
import { uploadsBucket } from "@/lib/uploads";

// Long enough to load a big file on a slow phone connection.
const LINK_SECONDS = 5 * 60;

// Opens an uploaded file: makes a private link that ends soon, and goes there.
export async function GET(_request: Request, { params }: RouteContext<"/files/[itemId]">) {
  const id = z.uuid().safeParse((await params).itemId);
  const file = id.success
    ? await queryAsUser((tx) =>
        tx.query.items.findFirst({
          columns: { title: true, filePath: true },
          where: and(eq(items.id, id.data), eq(items.kind, "file")),
        }),
      )
    : undefined;
  if (!file?.filePath) return message("This file is not here. It may have been deleted.", 404);

  const { data, error } = await (
    await uploadsBucket()
  ).createSignedUrl(file.filePath, LINK_SECONDS);
  if (error) {
    console.error("Storage did not make a link.");
    return message("This file did not open. Go back to Andam and try again.", 502);
  }
  // The library can add the name too, but it encodes it twice, which breaks "ñ" and "&".
  const name = encodeURIComponent(downloadName(file.title, file.filePath));
  const response = NextResponse.redirect(
    opensInBrowser(file.filePath) ? data.signedUrl : `${data.signedUrl}&download=${name}`,
  );
  response.headers.set("cache-control", "no-store");
  return response;
}

const message = (text: string, status: number) =>
  new Response(text, { status, headers: { "cache-control": "no-store" } });
