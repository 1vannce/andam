import type { UploadSpace } from "@/db/upload-limits";
import { canShrink, checkFile } from "@/lib/files";
import { dropUpload, finishUpload, startUpload } from "./actions";

// `id` is the new file's row, when the answer made it back.
export type UploadResult = {
  error?: string;
  canRetry?: boolean;
  id?: string;
  space?: UploadSpace;
};

// Files that may have reached Storage and could not be cleaned up, since the connection was
// lost. They take up space, so the next upload deletes them first.
const leftBehind = new Map<string, File>();

// Sends one file from the browser straight to Storage, then saves its row. When a step
// fails, it cleans up, so no file stays without a row. `removeLeftovers` in
// src/lib/uploads.ts catches what is left when even that fails.
export async function uploadFile(
  picked: File,
  spaceId: string,
  onProgress: (percent: number) => void,
): Promise<UploadResult> {
  const file = canShrink(picked.name)
    ? await import("@/lib/shrink-photo")
        .then(({ shrinkPhoto }) => shrinkPhoto(picked))
        // Its code may not load offline either. Then the photo goes as it is.
        .catch(() => picked)
    : picked;
  const checked = checkFile(file);
  if (checked.error !== undefined) return { error: checked.error };

  for (const [path, from] of leftBehind) {
    try {
      const { saved } = await dropUpload({ path });
      leftBehind.delete(path);
      // It was this very file, and only the answer was lost.
      if (saved && from === picked) return {};
    } catch {
      // Still offline. The upload below says so.
    }
  }

  let path: string | undefined;
  let error = "Not added. Please try again.";
  try {
    const start = await startUpload({ extension: checked.extension, size: file.size });
    if (start.error !== undefined) return { error: start.error, canRetry: true };
    path = start.path;
    const typed = new File([file], file.name, { type: checked.type });
    if (await send(start.url, typed, onProgress)) {
      const title = file.name.normalize("NFC").slice(0, 200);
      const finished = await finishUpload({ path, title, spaceId });
      if (!finished.error) return { id: finished.id, space: finished.space };
      // It did not fit, and trying again would not help.
      if (finished.space) error = finished.error;
    }
  } catch {
    error = "Not added. Check your connection and try again.";
  }
  if (path) {
    try {
      if ((await dropUpload({ path })).saved) return {};
    } catch {
      // Still offline.
      leftBehind.set(path, picked);
    }
  }
  return { error, canRetry: true };
}

// Answers whether Storage took the file, and throws when the connection is lost.
// `fetch` cannot report progress, so this uses the older request.
function send(url: string, file: File, onProgress: (percent: number) => void) {
  return new Promise<boolean>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.upload.onprogress = ({ loaded, total }) =>
      onProgress(Math.round((loaded / total) * 100));
    request.onload = () => resolve(request.status === 200);
    request.onerror = request.onabort = () => reject(new Error("The connection was lost."));
    // The same form that Supabase's own library sends.
    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", file);
    request.send(form);
  });
}
