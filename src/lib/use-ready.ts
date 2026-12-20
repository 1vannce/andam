import { useSyncExternalStore } from "react";

// True once the page's script runs, so a file picked before then is not lost.
const noChange = () => () => {};
export const useReady = () => useSyncExternalStore(noChange, () => true, () => false);
