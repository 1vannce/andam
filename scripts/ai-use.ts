import { countAiUse } from "../src/db/ai-turns";
import { connect } from "../src/db/client";
import { describeError } from "../src/db/describe-error";

const NAMES = {
  draft: "Get a draft",
  format: "Make a format from a teacher's instructions",
  flashcards: "Make flashcards",
  quiz: "Make a quiz",
};

// What people use the built-in AI for. Counts only, never who.
async function main() {
  const { db, close } = connect();
  try {
    for (const { action, week, all } of await countAiUse(db)) {
      const name = action ? NAMES[action] : "Before the action was kept";
      console.log(`${all} ${all === 1 ? "answer" : "answers"}, ${week} in the last 7 days: ${name}`);
    }
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error("The AI use was not counted.", describeError(error));
  process.exitCode = 1;
});
