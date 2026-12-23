import { parseArgs } from "node:util";
import { connect } from "../src/db/client";
import { describeError } from "../src/db/describe-error";
import { countUploadLimits, setUploadLimit } from "../src/db/upload-limits";

// Sets how much space one person's uploads may take. How to use it: docs/setup.md,
// "Uploaded files".
async function main() {
  const { values } = parseArgs({
    options: { email: { type: "string" }, mb: { type: "string" }, usual: { type: "boolean" } },
  });
  const mb = values.mb === undefined ? undefined : Number(values.mb);
  if (mb !== undefined && !(Number.isInteger(mb) && mb >= 0 && mb <= 1000)) {
    return fail("--mb must be a whole number from 0 to 1000.");
  }
  const changes = mb !== undefined || values.usual === true;
  if (mb !== undefined && values.usual) return fail("Use --mb or --usual, not both.");
  if (changes !== (values.email !== undefined)) {
    return fail("Use --email with --mb or --usual.");
  }

  const { db, close } = connect();
  try {
    if (values.email !== undefined) {
      if (!(await setUploadLimit(db, values.email, mb))) {
        return fail("Nobody with that email has signed in yet.");
      }
      console.log(mb === undefined ? "Back to the usual limit." : `Set to ${mb} MB.`);
    }
    // Counts only, never who.
    for (const { megabytes, people } of await countUploadLimits(db)) {
      console.log(`${megabytes} MB  ${people} ${people === 1 ? "person" : "people"}`);
    }
    console.log("Everyone else has the usual limit.");
  } finally {
    await close();
  }
}

function fail(message: string) {
  console.error(message);
  process.exitCode = 1;
}

main().catch((error) => {
  console.error("The limit was not set.", describeError(error));
  process.exitCode = 1;
});
