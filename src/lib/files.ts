// What can be uploaded. The "uploads" bucket in drizzle/0004_uploads.sql enforces the
// same size and types. A test in src/app/(app)/files/files.test.ts checks that they agree.

export const BUCKET = "uploads";
export const MAX_BYTES = 25 * 1024 * 1024;

// The space a person's uploads may take together, when they have no limit of their own.
// drizzle/0015_upload_limits.sql has the same number, and a test compares them.
export const USUAL_LIMIT = 30 * 1024 * 1024;
// A warning shows from here on.
export const isAlmostFull = ({ used, limit }: { used: number; limit: number }) =>
  used >= limit * 0.8;
// "4.2", for a line that says MB. A little is never 0, and full only when it is.
export const inMegabytes = (bytes: number) => {
  const tenths = (bytes / 1024 / 1024) * 10;
  return String((tenths < 1 ? Math.ceil(tenths) : Math.floor(tenths)) / 10);
};

export const FILE_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
} as const;
export type Extension = keyof typeof FILE_TYPES;
export const EXTENSIONS = Object.keys(FILE_TYPES) as [Extension, ...Extension[]];

export const extensionOf = (name: string): Extension | undefined => {
  const end = /\.([a-z]+)$/i.exec(name)?.[1].toLowerCase();
  return EXTENSIONS.find((extension) => extension === end);
};

type Checked =
  // The type to send. Some browsers leave `file.type` empty for a HEIC photo.
  | { error?: undefined; extension: Extension; type: string }
  | { error: string };

export function checkFile(file: { name: string; size: number; type: string }): Checked {
  const extension =
    extensionOf(file.name) ??
    // A photo picker may give a name with no ending.
    (/\.\w{1,5}$/.test(file.name)
      ? undefined
      : EXTENSIONS.find((extension) => FILE_TYPES[extension] === file.type));
  if (!extension) {
    return { error: "This type cannot be added. Use a photo, PDF, Word or PowerPoint file." };
  }
  if (file.size === 0) return { error: "This file is empty." };
  if (file.size > MAX_BYTES) return { error: "This file is over 25 MB. Use a smaller one." };
  return { extension, type: FILE_TYPES[extension] };
}

// Every browser shows these by itself. The rest are downloaded: Word, PowerPoint, and
// HEIC photos, which only Safari can show.
const SHOWN: (Extension | undefined)[] = ["jpg", "jpeg", "png", "webp", "gif", "pdf"];
export const opensInBrowser = (path: string) => SHOWN.includes(extensionOf(path));

// The title, with the file's own ending when the title has none or was cut short.
export const downloadName = (title: string, path: string) => {
  const extension = extensionOf(path);
  return !extension || extensionOf(title) === extension ? title : `${title}.${extension}`;
};

// GIF is not here: it may move, and a smaller copy would stand still.
const CAN_SHRINK: (Extension | undefined)[] = ["jpg", "jpeg", "png", "webp", "heic", "heif"];
export const canShrink = (name: string) => CAN_SHRINK.includes(extensionOf(name));

// What one PDF of the user's files can hold (src/lib/send-files.ts). Word, PowerPoint
// and HEIC files are attached in the chat as they are.
const PHOTOS: (Extension | null)[] = ["jpg", "jpeg", "png", "webp", "gif"];
export const isPhoto = (extension: Extension | null) => PHOTOS.includes(extension);
export const fitsInPdf = (extension: Extension | null) =>
  isPhoto(extension) || extension === "pdf";
