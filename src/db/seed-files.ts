import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { STARTING_FORMATS } from "../lib/template-sections";
import { peopleFileSchema } from "./starter-data";

// Errors name the file and the field, never the private values inside.
function readJson<T>(path: string, schema: z.ZodType<T>): T {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`${path} is missing or is not valid JSON.`);
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const fields = result.error.issues.map(
      (issue) => `${issue.path.join(".") || "(top level)"}: ${issue.code}`,
    );
    throw new Error(`${path} has wrong fields:\n${fields.join("\n")}`);
  }
  return result.data;
}

// Uses private.json when it exists, else the made-up example.json.
export function readSeedFiles(folder = "seed") {
  const privatePath = join(folder, "private.json");
  const source = existsSync(privatePath)
    ? privatePath
    : join(folder, "example.json");
  return {
    source,
    people: readJson(source, peopleFileSchema).people,
    // The formats of every pack in seed/packs/.
    templates: STARTING_FORMATS,
  };
}
