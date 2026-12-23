import { extensionOf } from "./files";
import { asJpeg } from "./photo-image";

// Makes a photo smaller on the device before it is uploaded, at the size the Word and PDF
// files use, so a page of a worksheet stays readable. Loaded only when a photo is picked.
// Whatever cannot be made smaller goes as it is: other files, a GIF, which may move, and a
// photo this browser cannot open, such as HEIC outside Safari.
export async function shrinkPhoto(file: File): Promise<File> {
  const extension = extensionOf(file.name);
  try {
    const { bytes } = await asJpeg(file);
    // Not worth a second loss of quality for a few kilobytes.
    if (bytes.byteLength > file.size * 0.9) return file;
    const name = extension ? file.name.slice(0, -extension.length - 1) : file.name;
    return new File([bytes as BlobPart], `${name}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
