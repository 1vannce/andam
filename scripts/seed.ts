import { connect } from "../src/db/client";
import { describeError } from "../src/db/describe-error";
import { readSeedFiles } from "../src/db/seed-files";
import { saveStarterData } from "../src/db/starter-data";

// Prints counts only, never names or emails.
async function main() {
  const { source, people, templates } = readSeedFiles();
  const { db, close } = connect();
  try {
    const { saved, alreadyClaimed } = await saveStarterData(
      db,
      people,
      templates,
    );
    console.log(`Read ${source} and ${templates.length} templates.`);
    console.log(`Saved: ${saved}. Already claimed, left alone: ${alreadyClaimed}.`);
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error("Seed failed.", describeError(error));
  process.exitCode = 1;
});
