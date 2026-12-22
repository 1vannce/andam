// Where the app and the test copies of Supabase listen. Only this computer can reach them.
// Two runs at the same time need their own ports: E2E_PORT_OFFSET=10 moves all three by 10.
const offset = Number(process.env.E2E_PORT_OFFSET ?? 0);
if (!Number.isInteger(offset) || offset < 0 || offset > 1000) {
  throw new Error("E2E_PORT_OFFSET must be a whole number from 0 to 1000");
}
export const APP_URL = `http://localhost:${3200 + offset}`;
export const AUTH_PORT = 54331 + offset;
export const AUTH_URL = `http://127.0.0.1:${AUTH_PORT}`;
export const DATABASE_PORT = 54332 + offset;

// Made-up people. Each test signs in as its own, so tests can run side by side.
export const STUDENTS = Array.from({ length: 300 }, (_, i) => `student${i + 1}@example.com`);
// Not on the allowed list. Each test that joins with a code uses its own.
export const INVITED = Array.from({ length: 40 }, (_, i) => `invited${i + 1}@example.com`);
// A code with no course, one for the IT course, and a full one.
export const INVITES = { any: "ANYAA-AAAAA", it: "ITAAA-AAAAA", full: "FULLA-AAAAA" };
export const OUTSIDER = "outsider@example.com";
// The address on the privacy page and in Report a problem.
export const CONTACT = "help@example.com";
export const FIRST_NAME = "Sample";
export const WELCOME = "Welcome to your sample account.";
