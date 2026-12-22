import { parseArgs } from "node:util";
import { connect } from "../src/db/client";
import { describeError } from "../src/db/describe-error";
import { closeInvite, createInvite, listInvites, showCode } from "../src/db/invites";
import { COURSES } from "../src/lib/template-sections";

// Makes, lists and closes invite codes. How to use it: README.md, "Invite people".
async function main() {
  const { values } = parseArgs({
    options: {
      seats: { type: "string" },
      course: { type: "string" },
      close: { type: "string" },
    },
  });
  const seats = values.seats === undefined ? undefined : Number(values.seats);
  const ids = COURSES.map(({ id }) => id);
  if (seats !== undefined && !(Number.isInteger(seats) && seats >= 1 && seats <= 100)) {
    return fail("--seats must be a whole number from 1 to 100.");
  }
  if (values.course !== undefined && !ids.includes(values.course)) {
    return fail(`--course must be one of: ${ids.join(", ")}.`);
  }
  if (values.course !== undefined && seats === undefined) return fail("Add --seats too.");
  if (values.close !== undefined && seats !== undefined) {
    return fail("Use --close on its own.");
  }

  const { db, close } = connect();
  try {
    if (seats !== undefined) {
      const code = await createInvite(db, { seats, course: values.course });
      console.log(`New code: ${showCode(code)}`);
    } else if (values.close !== undefined) {
      if (!(await closeInvite(db, values.close))) return fail("There is no such code.");
      console.log("Closed. People who already joined stay in.");
    }
    // Counts only, never who joined.
    for (const invite of await listInvites(db)) {
      const state = invite.seats === 0 ? "closed" : `${invite.used} of ${invite.seats} seats`;
      console.log(`${showCode(invite.code)}  ${invite.course ?? "any course"}  ${state}`);
    }
  } finally {
    await close();
  }
}

function fail(message: string) {
  console.error(message);
  process.exitCode = 1;
}

main().catch((error) => {
  console.error("Invite failed.", describeError(error));
  process.exitCode = 1;
});
