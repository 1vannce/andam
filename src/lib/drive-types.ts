import { z } from "zod";
import { EXTENSIONS, FILE_TYPES, type Extension } from "./files";

// Files from the user's own Google Drive. The file stays there: Andam keeps its ID, its
// name and its type. The code that talks to Google is in ./drive.ts, in the browser only.

// Google's own files have no bytes to download. Google gives them as a PDF.
const GOOGLE_TYPES = [
  "application/vnd.google-apps.document",
  "application/vnd.google-apps.presentation",
  "application/vnd.google-apps.spreadsheet",
] as const;

export const DRIVE_TYPES: [string, ...string[]] = [
  ...(new Set(Object.values(FILE_TYPES)) as unknown as [string]),
  ...GOOGLE_TYPES,
];

export const isGoogleType = (type: string) => GOOGLE_TYPES.some((google) => google === type);

// The kind of file that comes out of Drive.
export const driveExtension = (type: string): Extension | null =>
  isGoogleType(type) ? "pdf" : (EXTENSIONS.find((extension) => FILE_TYPES[extension] === type) ?? null);

export const driveIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);
export type DriveFile = { id: string; name: string; type: string };
// The most files picked and added at once.
export const MAX_PICKED = 20;

const storedType = z.object({ driveType: z.string() });
export const readDriveType = (content: unknown): string =>
  storedType.safeParse(content).data?.driveType ?? "";

// Works in any browser that is signed in to the right Google account.
export const driveLink = (driveId: string) =>
  `https://drive.google.com/open?id=${encodeURIComponent(driveId)}`;
