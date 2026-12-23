// The fixed choices the database accepts. No imports, so a client file can use them without
// bringing Drizzle along. A new one needs a migration: npm run db:generate.
export const THEMES = ["pink", "black-and-white", "lavender", "green"] as const;
export const MODES = ["light", "dark", "system"] as const;
export const LANGUAGES = ["en", "ceb", "tl"] as const;
export const TASK_STATUSES = ["todo", "doing", "done"] as const;
