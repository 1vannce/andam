import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { asUser, type Db } from "../src/db/as-user";
import { readSeedFiles } from "../src/db/seed-files";
import { normalizeCode } from "../src/db/invites";
import * as schema from "../src/db/schema";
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
// real migrations, and an Auth and a Storage server with only the calls that the app makes.
// Not covered: Google's own pages. See e2e/README.md.

type User = { id: string; email: string };
const users = new Map<string, User>();
const codes = new Map<string, User>();
const sessions = new Map<string, User>();
// Uploaded files, by path. Their rows are in `storage.objects`, under the real rules.
const files = new Map<string, { bytes: Buffer; type: string }>();
// The stand-in for Storage reaches the database as the app does, through the socket server,
// which keeps one connection's transaction apart from another's. Its transactions straight on
// the in-memory database would land in the middle of the app's.
let storage: Db;
let memory: PGlite;
let handedOut = 0;
let invitedOut = 0;

async function main() {
  const { db, client } = await createTestDb();
  memory = client;
  for (const email of [...STUDENTS, ...INVITED, OUTSIDER]) {
    users.set(email, await addUser(db, email));
  }
  await db.insert(schema.inviteCodes).values([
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
  storage = drizzle(
    postgres(`postgres://postgres:postgres@127.0.0.1:${DATABASE_PORT}/postgres`, {
      ssl: false,
      prepare: false,
      fetch_types: false,
    }),
    { schema },
  );

  // Last, since Playwright waits for this one.
  createServer(async (request, response) => {
    const { status, body, type = "application/json", location } = await answer(request).catch(
      // One bad request must not stop the server for every other test.
      (error): Answer => ({ status: 500, body: { msg: String(error) } }),
    );
    response.writeHead(status, {
      "content-type": type,
      // The browser sends files here itself, from the app's address.
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "*",
      "access-control-allow-headers": "*",
      ...(location && { location }),
    });
    response.end(type === "application/json" && body ? JSON.stringify(body) : body);
  }).listen(AUTH_PORT, "127.0.0.1");
}

type Answer = { status: number; body?: unknown; type?: string; location?: string };

async function answer(request: IncomingMessage): Promise<Answer> {
  const url = new URL(request.url!, AUTH_URL);
  const token = request.headers.authorization?.replace("Bearer ", "") ?? "";
  if (request.method === "OPTIONS") return { status: 204 };
  if (url.pathname.startsWith("/storage/v1/")) return store(request, url, sessions.get(token));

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
      const { auth_code: code } = JSON.parse((await bodyOf(request)).toString());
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

async function bodyOf(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
}

// Storage. The rules of the bucket run in the database, as they do live. A signed address
// works without a session, so its token is not checked again here.
async function store(request: IncomingMessage, url: URL, user?: User): Promise<Answer> {
  const path = decodeURIComponent(url.pathname.split("/uploads/")[1] ?? "");
  const address = url.pathname.replace("/storage/v1", "");
  const add = sql`insert into storage.objects (bucket_id, name) values ('uploads', ${path})`;

  if (request.method === "PUT" && address.startsWith("/object/upload/sign/")) {
    const form = await new Response(new Uint8Array(await bodyOf(request)), {
      headers: { "content-type": request.headers["content-type"] ?? "" },
    }).formData();
    const file = form.get("") as File;
    files.set(path, { bytes: Buffer.from(await file.arrayBuffer()), type: file.type });
    await storage.transaction(async (tx) => {
      await tx.execute(add);
      await tx.execute(sql`
        update storage.objects set metadata = jsonb_build_object('size', ${file.size}::int)
        where name = ${path}
      `);
    });
    return { status: 200, body: {} };
  }
  if (request.method === "GET" && address.startsWith("/object/sign/")) {
    const file = files.get(path);
    return file ? { status: 200, type: file.type, body: file.bytes } : { status: 404, body: {} };
  }

  if (!user) return { status: 403, body: { message: "No session" } };
  if (request.method === "POST" && address.startsWith("/object/upload/sign/")) {
    // Storage tries the insert rule, then takes the row back.
    const undo = new Error("undo");
    const refusal = await asUser(storage, user.id, async (tx) => {
      await tx.execute(add);
      throw undo;
    }).catch((error) => (error === undo ? undefined : error));
    if (refusal) return { status: 403, body: { message: "Refused by a rule" } };
    return { status: 200, body: { url: `${address}?token=test` } };
  }
  if (request.method === "POST" && address.startsWith("/object/sign/")) {
    return { status: 200, body: { signedURL: `${address}?token=test` } };
  }
  if (request.method === "DELETE" && address === "/object/uploads") {
    const { prefixes } = JSON.parse((await bodyOf(request)).toString()) as { prefixes: string[] };
    await removeObjects(user, prefixes);
    return { status: 200, body: [] };
  }
  return { status: 404, body: { message: "Not part of the test server" } };
}

// The app deletes a file inside its own transaction, which waits for this answer. The socket
// server lets nobody else in until that transaction ends, so the delete can then only run
// inside it, straight on the database. Its rules still apply: it already runs as the user.
async function removeObjects(user: User, names: string[]) {
  let done = false;
  const queued = asUser(storage, user.id, (tx) =>
    tx.execute(sql`delete from storage.objects where name in ${names}`),
  ).finally(() => (done = true));
  const inside = async () => {
    while (!done) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      if (done || !memory.isInTransaction()) continue;
      // Only in a transaction of this user. A file with no row is a success too, as it is live.
      const { rows } = await memory.query<{ mine: boolean }>(
        "select current_setting('request.jwt.claim.sub', true) = $1 as mine",
        [user.id],
      );
      if (!rows[0].mine) continue;
      await memory.query("delete from storage.objects where name = any($1)", [names]);
      return;
    }
  };
  await Promise.race([queued, inside()]);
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
