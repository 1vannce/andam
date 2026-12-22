import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { readSeedFiles } from "../src/db/seed-files";
import { normalizeCode } from "../src/db/invites";
import { inviteCodes } from "../src/db/schema";
import { saveStarterData } from "../src/db/starter-data";
import { addUser, createTestDb } from "../src/db/test-db";
import {
  AUTH_PORT,
  AUTH_URL,
  DATABASE_PORT,
  FIRST_NAME,
  INVITED,
  INVITES,
  OUTSIDER,
  STUDENTS,
  WELCOME,
} from "./settings";

// Stands in for Supabase in the browser tests: a throwaway in-memory database with the
// real migrations, and an Auth server with only the calls that the app makes.
// Not covered: Storage, and Google's own pages. See e2e/README.md.

type User = { id: string; email: string };
const users = new Map<string, User>();
const codes = new Map<string, User>();
const sessions = new Map<string, User>();
let handedOut = 0;
let invitedOut = 0;

async function main() {
  const { db, client } = await createTestDb();
  for (const email of [...STUDENTS, ...INVITED, OUTSIDER]) {
    users.set(email, await addUser(db, email));
  }
  await db.insert(inviteCodes).values([
    { code: normalizeCode(INVITES.any), seats: INVITED.length },
    { code: normalizeCode(INVITES.it), seats: INVITED.length, course: "it" },
    { code: normalizeCode(INVITES.full), seats: 0 },
  ]);
  await saveStarterData(
    db,
    STUDENTS.map((email) => ({
      email,
      name: `${FIRST_NAME} Student`,
      theme: "pink" as const,
      mode: "light" as const,
      welcomeMessage: WELCOME,
      spaces: [{ name: "Sample Biology" }, { name: "Sample Physics" }],
    })),
    readSeedFiles("seed").templates,
  );
  await new PGLiteSocketServer({
    db: client,
    host: "127.0.0.1",
    port: DATABASE_PORT,
    maxConnections: 50,
  }).start();

  // Last, since Playwright waits for this one.
  createServer(async (request, response) => {
    const { status, body, type = "application/json", location } = await answer(request).catch(
      // One bad request must not stop the server for every other test.
      (error): Answer => ({ status: 500, body: { msg: String(error) } }),
    );
    response.writeHead(status, {
      "content-type": type,
      ...(location && { location }),
    });
    response.end(type === "application/json" && body ? JSON.stringify(body) : body);
  }).listen(AUTH_PORT, "127.0.0.1");
}

type Answer = { status: number; body?: unknown; type?: string; location?: string };

async function answer(request: IncomingMessage): Promise<Answer> {
  const url = new URL(request.url!, AUTH_URL);
  const token = request.headers.authorization?.replace("Bearer ", "") ?? "";

  switch (`${request.method} ${url.pathname}`) {
    case "GET /ready":
      return { status: 200, body: {} };

    // For the tests only: a person no other test has used.
    case "POST /next-student": {
      const email = STUDENTS[handedOut++];
      if (!email) return { status: 500, body: "Add more STUDENTS in e2e/settings.ts." };
      return { status: 200, body: users.get(email) };
    }

    // The same, for a person who needs an invite code.
    case "POST /next-invited": {
      const email = INVITED[invitedOut++];
      if (!email) return { status: 500, body: "Add more INVITED in e2e/settings.ts." };
      return { status: 200, body: users.get(email) };
    }

    // Google's "Choose an account" page.
    case "GET /auth/v1/authorize":
      return {
        status: 200,
        type: "text/html",
        body: `<!doctype html><title>Test accounts</title><form action="/choose">
          <input type="hidden" name="back" value="${url.searchParams.get("redirect_to")}">
          <label>Email <input name="email"></label><button>Choose</button></form>`,
      };
    case "GET /choose": {
      const user = users.get(url.searchParams.get("email") ?? "");
      if (!user) return { status: 400, body: { msg: "Not a person in e2e/settings.ts" } };
      const code = randomUUID();
      codes.set(code, user);
      return { status: 303, location: `${url.searchParams.get("back")}?code=${code}` };
    }

    case "POST /auth/v1/token": {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk);
      const { auth_code: code } = JSON.parse(Buffer.concat(chunks).toString());
      const user = codes.get(code);
      if (!user) return { status: 400, body: { error_code: "bad_code", msg: "Unknown code" } };
      codes.delete(code);
      return { status: 200, body: startSession(user) };
    }
    case "GET /auth/v1/user": {
      const user = sessions.get(token);
      return user
        ? { status: 200, body: describe(user) }
        : { status: 403, body: { error_code: "session_not_found", msg: "No session" } };
    }
    case "POST /auth/v1/logout":
      sessions.delete(token);
      return { status: 204 };
    default:
      return { status: 404, body: { msg: "Not part of the test server" } };
  }
}

function startSession(user: User) {
  const expiresIn = 60 * 60;
  const expiresAt = Math.floor(Date.now() / 1000) + expiresIn;
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  // Shaped like Supabase's token. The app never trusts it without asking this server.
  const token = [
    part({ alg: "HS256", typ: "JWT" }),
    part({ sub: user.id, exp: expiresAt, session_id: randomUUID() }),
    "test",
  ].join(".");
  sessions.set(token, user);
  return {
    access_token: token,
    token_type: "bearer",
    expires_in: expiresIn,
    expires_at: expiresAt,
    refresh_token: randomUUID(),
    user: describe(user),
  };
}

const describe = ({ id, email }: User) => ({
  id,
  email,
  aud: "authenticated",
  role: "authenticated",
  app_metadata: { provider: "google" },
  user_metadata: {},
  identities: [{ provider: "google", identity_data: { email, email_verified: true } }],
});

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
