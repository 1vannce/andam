import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { expect, test } from "vitest";
import { addUser, createTestDb } from "./test-db";

// A folder with the migrations up to this one, as the hosted database had them before.
function migrationsUpTo(last: number) {
  const folder = mkdtempSync(join(tmpdir(), "andam-migrations-"));
  cpSync("drizzle", folder, { recursive: true });
  const file = join(folder, "meta/_journal.json");
  const journal = JSON.parse(readFileSync(file, "utf8")) as { entries: { idx: number }[] };
  journal.entries = journal.entries.filter(({ idx }) => idx <= last);
  writeFileSync(file, JSON.stringify(journal));
  return folder;
}

test("migrations 0021 and 0022 keep the rows that are there, and take out only the old rules", async () => {
  const folder = migrationsUpTo(20);
  const { db, close } = await createTestDb(folder);
  try {
    const ana = await addUser(db, "ana@example.com");
    const old = new Date("2026-12-01T00:00:00Z").toISOString();
    await db.execute(sql`insert into ai_requests (owner_id) values (${ana.id})`);
    await db.execute(sql`insert into ai_past_requests (created_at) values (${old})`);
    const word = "Word file (.docx), A4 or short bond paper.";
    const printed =
      "It is printed, the activity is done at home, and it is turned in with documentation.";
    const unslop = 'Run "unslop" on the text (an editing pass that removes AI-sounding writing).';
    const rules = {
      starting: ["Never make up results.", word, printed, unslop],
      "added to": [word, "My own rule.", unslop, "Another of mine."],
      changed: ["Word file (.docx), A4 only.", `${unslop} Please.`, word.toLowerCase()],
      "only old": [word, printed],
      none: [],
    };
    for (const [name, list] of Object.entries(rules)) {
      await db.execute(
        sql`insert into templates (owner_id, name, kind, sections, rules, updated_at)
            values (${ana.id}, ${name}, 'lab-worksheet', '[]', ${JSON.stringify(list)}::jsonb, ${old})`,
      );
    }

    // A copy in a format of the user's own is theirs.
    await db.execute(
      sql`insert into templates (owner_id, name, kind, sections, rules, updated_at)
          values (${ana.id}, 'own', 'own', '[]', ${JSON.stringify([word])}::jsonb, ${old})`,
    );

    await migrate(db as unknown as PgliteDatabase, { migrationsFolder: "drizzle" });

    const after = await db.query.templates.findMany();
    expect(Object.fromEntries(after.map((row) => [row.name, row.rules]))).toEqual({
      starting: ["Never make up results."],
      "added to": ["My own rule.", "Another of mine."],
      changed: rules.changed,
      "only old": [],
      none: [],
      own: [word],
    });
    // A format does not look as if the user just changed it.
    expect(new Set(after.map(({ updatedAt }) => updatedAt.toISOString()))).toEqual(new Set([old]));
    expect(await db.query.aiRequests.findMany()).toMatchObject([{ ownerId: ana.id, action: null }]);
    expect(await db.query.aiPastRequests.findMany()).toMatchObject([{ action: null }]);
  } finally {
    await close();
    rmSync(folder, { recursive: true });
  }
  // It migrates a database in two steps, which can take longer than the usual 5 seconds
  // when every test file runs at once.
}, 30_000);
