import { connect } from "../src/db/client";
import { countTypedCourses } from "../src/db/course";
import { describeError } from "../src/db/describe-error";

// Which courses people typed because none on the list was theirs, to see which pack to make
// next. Counts only, never who.
async function main() {
  const { db, close } = connect();
  try {
    const courses = await countTypedCourses(db);
    for (const { name, people, asked } of courses) {
      console.log(`${people} ${people === 1 ? "person" : "people"}, ${asked} asked for a pack: ${name}`);
    }
    if (courses.length === 0) console.log("Nobody typed a course of their own yet.");
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error("The courses were not counted.", describeError(error));
  process.exitCode = 1;
});
