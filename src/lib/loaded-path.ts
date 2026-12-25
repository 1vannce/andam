// Runs in <head>, before anything can be tapped: the address this page's HTML was made for.
// `usePath` (./use-path.ts) starts from it.
export const LOADED_PATH_SCRIPT = "window.loadedPath = location.pathname;";

declare global {
  interface Window {
    loadedPath: string;
  }
}
