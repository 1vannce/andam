import { downloadName, FILE_TYPES, fitsInPdf } from "@/lib/files";
import type { SendFile } from "@/lib/send-files";

// Phones that can hand files to another app, such as an AI chat app.
export const canShareFiles = () =>
  typeof navigator.canShare === "function" && typeof navigator.share === "function";

// Chrome and the browsers made from it. Only they have `userAgentData`.
const isChromium = () => "userAgentData" in navigator;

// What Chromium takes in one share. With more, it refuses all of it, with the same error as a
// late tap. See kMaxSharedFileCount and kMaxSharedFileBytes in navigator_share.cc.
export const MOST_FILES = 10;
const MOST_BYTES = 50 * 1024 * 1024;

// Whether the share sheet takes this file, told by its name and type, before it is loaded.
export function canShareFile({ title, extension }: Pick<SendFile, "title" | "extension">) {
  if (!canShareFiles() || !extension) return false;
  // Chromium says yes to every file, then refuses all but some types, with the same error as
  // a late tap. Of the ones Andam keeps, it takes photos and PDFs, the same as one PDF does,
  // and not Word, PowerPoint or HEIC. See share_service_impl.cc.
  if (isChromium() && !fitsInPdf(extension)) return false;
  const type = FILE_TYPES[extension];
  return navigator.canShare({
    files: [new File(["x"], downloadName(title, `.${extension}`), { type })],
  });
}

// The ticked files in three: those that go in one share, those over its limit, and those the
// browser cannot share at all.
export function sortForShare<T extends Pick<SendFile, "title" | "extension">>(files: T[]) {
  const fine = files.filter(canShareFile);
  const most = isChromium() ? MOST_FILES : fine.length;
  return {
    going: fine.slice(0, most),
    over: fine.slice(most),
    refused: files.filter((file) => !fine.includes(file)),
  };
}

// Told only once the files are loaded, since the page does not have their sizes.
export const tooBigToShare = (files: Pick<File, "size">[]) =>
  isChromium() && files.reduce((sum, { size }) => sum + size, 0) > MOST_BYTES;
