import { plainText, type Block, type Run } from "./document";
import type { WorkPhoto } from "./work";

// Places the user's own photos in saved work: each one goes at the end of the part it
// belongs to, after the AI's text there, so every word of the text stays as it is.

// "## 8. Documentation:", "6. Documentation", "VIII. Documentation" and
// "**Documentation**" all name the part "Documentation".
const partName = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/^(\d+|[ivxlc]+|[a-z])[.)]\s+/, "")
    .replace(/[:.]\s*$/, "")
    .replace(/\s+&\s+/g, " and ")
    .replace(/\s+/g, " ");

// Where a part starts: a heading with its name, or a line that is only its name. A
// numbered line, such as "6. Documentation:", is read as a list of one. A line of a
// checklist starts no part.
function startsPart(block: Block, names: Set<string>): string | undefined {
  if (block.type === "list") {
    const [item, ...more] = block.items;
    const [first, ...rest] = item?.blocks ?? [];
    if (item?.ticked !== undefined) return undefined;
    if (more.length > 0 || rest.length > 0 || first?.type !== "paragraph") return undefined;
    return startsPart(first, names);
  }
  if (block.type !== "heading" && block.type !== "paragraph") return undefined;
  const text = plainText(block.runs);
  if (block.type === "paragraph" && text.includes("\n")) return undefined;
  const name = partName(text);
  return names.has(name) ? name : undefined;
}

// Every part of the work's template, in order, and whether it holds photos.
export type PhotoPart = { title: string; photos: boolean };

export function placePhotos(blocks: Block[], parts: PhotoPart[], photos: WorkPhoto[]): Block[] {
  if (photos.length === 0) return blocks;
  const names = new Set(parts.map(({ title }) => partName(title)));
  const photoBlocks = (part: string): Block[] =>
    photos
      .filter((photo) => photo.part === part)
      .map(({ fileId, caption }) => ({
        type: "photo",
        fileId,
        caption: caption.trim() ? [{ text: caption.trim() }] : [],
      }));

  // Where each part starts in the text, the first time it is named.
  const starts = new Map<string, number>();
  blocks.forEach((block, i) => {
    const name = startsPart(block, names);
    if (name && !starts.has(name)) starts.set(name, i);
  });

  // A part ends where the next part, or a heading as big as its own, starts.
  const endOf = (start: number) => {
    const first = blocks[start];
    const level = first.type === "heading" ? first.level : Infinity;
    for (let i = start + 1; i < blocks.length; i++) {
      const block = blocks[i];
      if (startsPart(block, names)) return i;
      if (block.type === "heading" && block.level <= level) return i;
    }
    return blocks.length;
  };

  const inserts = new Map<number, Block[]>();
  const unplaced: Block[] = [];
  for (const { title, photos: holdsPhotos } of parts) {
    if (!holdsPhotos) continue;
    const placed = photoBlocks(title);
    if (placed.length === 0) continue;
    const start = starts.get(partName(title));
    if (start === undefined) {
      // The text never names the part: the photos go at the end, under its name.
      unplaced.push({ type: "heading", level: 2, runs: [{ text: title }] }, ...placed);
      continue;
    }
    const end = endOf(start);
    inserts.set(end, [...(inserts.get(end) ?? []), ...placed]);
  }

  const result = blocks.flatMap((block, i) => [...(inserts.get(i) ?? []), block]);
  return [...result, ...(inserts.get(blocks.length) ?? []), ...unplaced];
}

// A photo ready for a Word or PDF file: a JPEG, turned the right way up.
export type PhotoImage = { bytes: Uint8Array; width: number; height: number };
export type PhotoImages = ReadonlyMap<string, PhotoImage>;

// Its size on the page, never wider than the text or taller than `maxHeight`, and
// never bigger than the photo itself.
export function fitPhoto(image: PhotoImage, maxWidth: number, maxHeight: number) {
  const scale = Math.min(1, maxWidth / image.width, maxHeight / image.height);
  return { width: image.width * scale, height: image.height * scale };
}

// Shown in place of a photo that is gone or did not load. The download says so too.
export const MISSING_PHOTO: Run = { text: "[BLANK: photo did not load]", blank: true };
