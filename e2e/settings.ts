// Where the test copies of Supabase listen. Only this computer can reach them.
export const APP_URL = "http://localhost:3200";
export const AUTH_PORT = 54331;
export const AUTH_URL = `http://127.0.0.1:${AUTH_PORT}`;
export const DATABASE_PORT = 54332;

// Made-up people. Each test signs in as its own, so tests can run side by side.
export const STUDENTS = Array.from({ length: 300 }, (_, i) => `student${i + 1}@example.com`);
export const OUTSIDER = "outsider@example.com";
export const FIRST_NAME = "Sample";
export const WELCOME = "Welcome to your sample account.";
