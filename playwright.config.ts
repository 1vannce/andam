import { defineConfig, devices } from "@playwright/test";
import { APP_URL, AUTH_URL, CONTACT, DATABASE_PORT, STUDENTS } from "./e2e/settings";

// Browser tests in e2e/, against a production build. Nothing here reaches the hosted
// Supabase: e2e/backend.ts stands in for it. These values win over .env.local, and a
// server that is already running is never reused, since it could have the real ones.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [[process.env.CI ? "github" : "list"], ["html", { open: "never" }]],
  use: {
    baseURL: APP_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "phone", use: devices["Pixel 7"], testIgnore: "layout.spec.ts" },
    {
      name: "laptop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      name: "Supabase",
      command: "npx tsx e2e/backend.ts",
      url: `${AUTH_URL}/ready`,
      reuseExistingServer: false,
    },
    {
      name: "App",
      command: `npm run build && npm run start -- -p ${new URL(APP_URL).port}`,
      url: `${APP_URL}/sign-in`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: AUTH_URL,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-key",
        // The test database keeps connections apart only inside a transaction. All app queries
        // run in one, but the driver's own type lookup does not, so `fetch_types` turns it off.
        DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${DATABASE_PORT}/postgres?sslmode=disable&fetch_types=false`,
        ALLOWED_EMAILS: STUDENTS.join(","),
        CONTACT_EMAIL: CONTACT,
        OPEN_PLACES: "", // off, as it is until the owner turns it on
        GROQ_API_KEY: "", // off, so no run ever uses a real key from .env.local
        // Made up. The tests stand in for Google (e2e/drive.spec.ts), so none is ever sent to it.
        NEXT_PUBLIC_GOOGLE_CLIENT_ID: "test-client",
        NEXT_PUBLIC_GOOGLE_API_KEY: "test-key",
        NEXT_PUBLIC_GOOGLE_PROJECT_NUMBER: "123",
      },
    },
  ],
});
