// Whether this copy of Andam is set up for Google Drive. Without all three, the button is
// not shown and uploads work as before. See docs/setup.md, "Google Drive".
export const DRIVE_READY = Boolean(
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID &&
    process.env.NEXT_PUBLIC_GOOGLE_API_KEY &&
    process.env.NEXT_PUBLIC_GOOGLE_PROJECT_NUMBER,
);
