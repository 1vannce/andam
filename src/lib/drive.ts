import { dropDrivePass, drivePass, drivePrompt, keepDrivePass } from "./drive-pass";
import { DRIVE_TYPES, isGoogleType, type DriveFile } from "./drive-types";

// Google Drive, in the browser only. Loaded with import() when the user taps a Drive button
// or sends a Drive file, so nobody else's browser talks to Google here. It asks only for
// `drive.file`: Andam reaches the files the user picks, and nothing else in their Drive.

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const API = "https://www.googleapis.com/drive/v3/files";

// Next.js puts these in when it builds, so each needs its full name. None is a secret:
// the browser has to send them, and Google accepts them only from Andam's own address.
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
const PROJECT_NUMBER = process.env.NEXT_PUBLIC_GOOGLE_PROJECT_NUMBER;

// "closed": the user closed Google's window or said no. "blocked": the browser did not open
// it, since loading took too long to count as the same tap. A second tap works.
export type DriveProblem = "closed" | "blocked" | "failed" | "gone";
export class DriveError extends Error {
  constructor(readonly problem: DriveProblem) {
    super(`Google Drive: ${problem}`);
  }
}

// Only the parts of Google's two scripts that are used here.
type TokenAnswer = { access_token?: string; expires_in?: number | string; scope?: string };
type PickerAnswer = {
  action: string;
  docs?: { id: string; name: string; mimeType: string }[];
};
type Builder = {
  addView(view: object): Builder;
  enableFeature(feature: string): Builder;
  setAppId(id: string): Builder;
  setDeveloperKey(key: string): Builder;
  setOAuthToken(token: string): Builder;
  setMaxItems(count: number): Builder;
  setSize(width: number, height: number): Builder;
  setCallback(callback: (answer: PickerAnswer) => void): Builder;
  build(): { setVisible(visible: boolean): void };
};
type DocsView = { setMimeTypes(types: string): DocsView; setIncludeFolders(on: boolean): DocsView };
declare global {
  interface Window {
    gapi?: { load(name: string, options: { callback(): void; onerror(): void }): void };
    google?: {
      accounts?: {
        oauth2: {
          initTokenClient(options: {
            client_id: string;
            scope: string;
            callback(answer: TokenAnswer): void;
            error_callback(error: { type: string }): void;
          }): { requestAccessToken(options: { prompt: string }): void };
        };
      };
      picker?: {
        DocsView: new () => DocsView;
        PickerBuilder: new () => Builder;
        Feature: { MULTISELECT_ENABLED: string };
        Action: { PICKED: string; CANCEL: string };
      };
    };
  }
}

const scripts = new Map<string, Promise<void>>();
function loadScript(src: string): Promise<void> {
  const loading =
    scripts.get(src) ??
    new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        // So the next tap tries again.
        scripts.delete(src);
        script.remove();
        reject(new DriveError("failed"));
      };
      document.head.append(script);
    });
  scripts.set(src, loading);
  return loading;
}

async function getToken(): Promise<string> {
  const pass = drivePass();
  if (pass) return pass;
  if (!CLIENT_ID) throw new DriveError("failed");
  const clientId = CLIENT_ID;
  await loadScript("https://accounts.google.com/gsi/client");
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) return reject(new DriveError("failed"));
    oauth2
      .initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        callback: ({ access_token: token, expires_in: seconds, scope }) => {
          // The user can untick the permission in Google's window and still go on.
          if (!token || !scope?.split(" ").includes(SCOPE)) return reject(new DriveError("closed"));
          keepDrivePass(token, Number(seconds ?? 0));
          resolve(token);
        },
        error_callback: ({ type }) =>
          reject(
            new DriveError(
              type === "popup_failed_to_open" ? "blocked" : type === "popup_closed" ? "closed" : "failed",
            ),
          ),
      })
      // Asks again only when Google needs it to, or when the account may be the wrong one.
      .requestAccessToken({ prompt: drivePrompt() });
  });
}

export const MAX_PICKED = 20;

// The room above Google's window for Andam's own close button. As in src/app/globals.css.
const CLOSE_ROOM = 56;

// Opens Google's own file picker. Empty when the user closes it, there or with `signal`.
// `onOpen` runs once it shows. A browser that blocks Google's cookies on other sites gets a
// sign-in page in it, with no close button of its own, and a pick made after that never arrives.
export async function pickDriveFiles({
  signal,
  onOpen,
}: {
  signal: AbortSignal;
  onOpen(): void;
}): Promise<DriveFile[]> {
  const token = await getToken();
  await loadScript("https://apis.google.com/js/api.js");
  await new Promise<void>((resolve, reject) => {
    if (!window.gapi) return reject(new DriveError("failed"));
    window.gapi.load("picker", {
      callback: resolve,
      onerror: () => reject(new DriveError("failed")),
    });
  });
  const picker = window.google?.picker;
  if (!picker || !API_KEY || !PROJECT_NUMBER) throw new DriveError("failed");
  const view = new picker.DocsView().setIncludeFolders(true).setMimeTypes(DRIVE_TYPES.join());
  const builder = new picker.PickerBuilder()
    .addView(view)
    .enableFeature(picker.Feature.MULTISELECT_ENABLED)
    .setMaxItems(MAX_PICKED)
    // As big as the screen allows, less the window's border. Google stops at 1051 by 650,
    // and its own size is smaller.
    .setSize(window.innerWidth - 2, window.innerHeight - 2 - CLOSE_ROOM)
    // Without the project's number, `drive.file` does not reach the picked files.
    .setAppId(PROJECT_NUMBER)
    .setDeveloperKey(API_KEY)
    .setOAuthToken(token);
  if (signal.aborted) return [];
  return new Promise((resolve) => {
    const shown = builder
      .setCallback(({ action, docs = [] }) => {
        if (action === picker.Action.CANCEL) resolve([]);
        if (action === picker.Action.PICKED) {
          resolve(docs.map(({ id, name, mimeType }) => ({ id, name, type: mimeType })));
        }
      })
      .build();
    signal.addEventListener("abort", () => {
      shown.setVisible(false);
      resolve([]);
    });
    shown.setVisible(true);
    onOpen();
  });
}

// The file itself, for the AI app the user picks. A Google Doc, Slides or Sheet comes as a PDF.
export async function loadDriveFile({ id, type }: { id: string; type: string }): Promise<Blob> {
  const token = await getToken();
  const address = `${API}/${encodeURIComponent(id)}`;
  const response = await fetch(
    isGoogleType(type)
      ? `${address}/export?mimeType=application%2Fpdf`
      : `${address}?alt=media&supportsAllDrives=true`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (response.ok) return response.blob();
  // Ended or taken back in the user's Google account: ask again next time.
  if (response.status === 401) dropDrivePass();
  // Google says "not found" for a deleted file, and for one this account did not pick here.
  throw new DriveError(response.status === 404 ? "gone" : "failed");
}
