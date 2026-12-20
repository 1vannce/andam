// Puts the photo reader's files (Tesseract.js, its engine and its English data) in
// public/reader, so Andam serves them itself and no other service is contacted. Runs
// before `npm run dev` and `npm run build`. Git ignores the copies.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const reader = require.resolve("tesseract.js/package.json");
// The engine that goes with this version of the reader.
const engine = dirname(createRequire(reader).resolve("tesseract.js-core/package.json"));
const english = dirname(require.resolve("@tesseract.js-data/eng/package.json"));

const to = "public/reader";
mkdirSync(to, { recursive: true });
for (const file of [
  join(dirname(reader), "dist/worker.min.js"),
  // One for each kind of processor. The browser downloads only the one it can run.
  join(engine, "tesseract-core-lstm.wasm.js"),
  join(engine, "tesseract-core-simd-lstm.wasm.js"),
  join(engine, "tesseract-core-relaxedsimd-lstm.wasm.js"),
  join(english, "4.0.0_best_int/eng.traineddata.gz"),
]) {
  copyFileSync(file, join(to, file.split(/[\\/]/).at(-1)));
}
