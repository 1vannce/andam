import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { connect } from "../src/db/client";
import { describeError } from "../src/db/describe-error";
import { readAllRows } from "../src/db/export-rows";

// Outside the repo, so an export can never be committed.
const folder = join(homedir(), "andam-exports");

async function main() {
  const { db, close } = connect();
  try {
    const rows = await readAllRows(db);
    const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
    const file = join(folder, `andam-${stamp}.json`);
    mkdirSync(folder, { recursive: true });
    // "wx" refuses to replace an older export.
    writeFileSync(file, JSON.stringify(rows, null, 2), {
      flag: "wx",
      mode: 0o600,
    });
    for (const [table, list] of Object.entries(rows)) {
      console.log(`${table}: ${list.length}`);
    }
    console.log(`Saved ${file}`);
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error("Export failed.", describeError(error));
  process.exitCode = 1;
});
