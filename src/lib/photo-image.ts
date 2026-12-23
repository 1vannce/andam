import type { PhotoImage } from "./photos";

// Loaded only when a download starts or a photo is uploaded. Runs in the browser.

// Big enough to print sharp across a page, small enough to keep the file light.
const MAX_SIDE = 2400;

// Turns a photo into a JPEG, for the Word and PDF files and for an upload: the right way up,
// since phones often save a photo sideways with a note to turn it, and on white,
// since a JPEG has no see-through parts.
export async function asJpeg(photo: Blob): Promise<PhotoImage> {
  const bitmap = await decode(photo);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The photo could not be drawn.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const jpeg = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.88),
  );
  if (!jpeg) throw new Error("The photo could not be drawn.");
  return { bytes: new Uint8Array(await jpeg.arrayBuffer()), width, height };
}

async function loadPhoto(fileId: string): Promise<PhotoImage> {
  const response = await fetch(`/files/${fileId}`);
  if (!response.ok) throw new Error("The photo did not load.");
  // After the session ends, this is the sign-in page instead, and `asJpeg` throws.
  return asJpeg(await response.blob());
}

// Older browsers do not know "from-image" and throw. They turn photos by themselves.
async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return createImageBitmap(file);
  }
}

// One at a time, so a phone does not hold many big photos at once. A photo that does
// not load is left out, and the files show a marked blank in its place.
export async function loadPhotos(
  fileIds: string[],
): Promise<{ images: Map<string, PhotoImage>; failed: number }> {
  const images = new Map<string, PhotoImage>();
  let failed = 0;
  for (const fileId of new Set(fileIds)) {
    try {
      images.set(fileId, await loadPhoto(fileId));
    } catch {
      failed += 1;
    }
  }
  return { images, failed };
}
