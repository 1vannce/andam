import { downloadName, FILE_TYPES, fitsInPdf } from "@/lib/files";
import type { SendFile } from "@/lib/send-files";

// Phones that can hand files to another app, such as an AI chat app.
export const canShareFiles = () =>
  typeof navigator.canShare === "function" && typeof navigator.share === "function";

// Whether the share sheet takes this file, told by its name and type, before it is loaded.
export function canShareFile({ title, extension }: Pick<SendFile, "title" | "extension">) {
  if (!canShareFiles() || !extension) return false;
  // Chrome and the browsers made from it say yes to every file, then refuse all but some
  // types, with the same error as a late tap. Of the ones Andam keeps, they take photos and
  // PDFs, the same as one PDF does, and not Word, PowerPoint or HEIC. Only they have
  // `userAgentData`. See share_service_impl.cc in Chromium.
  if ("userAgentData" in navigator && !fitsInPdf(extension)) return false;
  const type = FILE_TYPES[extension];
  return navigator.canShare({
    files: [new File(["x"], downloadName(title, `.${extension}`), { type })],
  });
}
