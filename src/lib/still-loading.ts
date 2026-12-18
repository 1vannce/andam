// The line a slow page adds under its skeleton, in each app language. Only English
// shows until the language setting is on main. Then these move into its text files
// as "common.stillLoading", and the skeleton shows the one the device uses.
// A native speaker checks the Bisaya and Tagalog lines before they ship.
export const STILL_LOADING = {
  en: "Still loading...",
  ceb: "Kadiyot lang...",
  tl: "Sandali lang...",
} as const;
