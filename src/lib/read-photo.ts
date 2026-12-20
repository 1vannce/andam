import { cleanPage, evenLight, inkOf, tiltOf, toGray } from "./clean-photo";
import type { Piece } from "./page-lines";
import { piecesOf } from "./photo-words";

// Reads the text in photos on the device, with Tesseract.js. Loaded only when a photo or
// a scan is picked. The reader's files come from Andam itself (scripts/copy-reader.mjs),
// behind sign-in like any other file, and the photo is never sent anywhere.

// Big enough to tell a colon from a smudge, small enough for a phone.
const MAX_SIDE = 3000;
// A phone that takes longer than this for one photo is stuck.
const MAX_WAIT = 120_000;

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("The photo could not be drawn.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  return { canvas, context };
}

// Older browsers do not know "from-image" and throw. They turn photos by themselves.
async function decode(photo: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(photo, { imageOrientation: "from-image" });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return createImageBitmap(photo);
  }
}

// The page the right way up and level, with even light and no table lines.
async function prepare(photo: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await decode(photo);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const { canvas, context } = canvasOf(width, height);
  context.drawImage(bitmap, 0, 0, width, height);

  const grayOf = () => toGray(context.getImageData(0, 0, width, height).data, width, height);
  let gray = grayOf();
  const tilt = tiltOf(inkOf(evenLight(gray)), width, height);
  if (Math.abs(tilt) > 0.05) {
    context.fillRect(0, 0, width, height);
    context.translate(width / 2, height / 2);
    context.rotate((-tilt * Math.PI) / 180);
    context.drawImage(bitmap, -width / 2, -height / 2, width, height);
    context.resetTransform();
    gray = grayOf();
  }
  bitmap.close();

  const { data } = cleanPage(gray);
  const image = context.createImageData(width, height);
  const points = image.data;
  for (let i = 0, at = 0; i < data.length; i++, at += 4) {
    points[at] = points[at + 1] = points[at + 2] = data[i];
    points[at + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

// Starts the reader, which downloads its files the first time. It stops when `signal`
// says so, and must be closed, so it does not go on using the phone.
export async function openPhotoReader(signal: AbortSignal) {
  const { createWorker, PSM } = await import("tesseract.js");
  const folder = `${location.origin}/reader`;
  let fail: (error: Error) => void = () => {};
  // The reader can also fail, or be stopped, without ever answering.
  const failed = new Promise<never>((_, reject) => (fail = reject));
  failed.catch(() => {});
  const inTime = <T>(work: Promise<T>) => {
    const timer = setTimeout(() => fail(new Error("Took too long.")), MAX_WAIT);
    return Promise.race([work, failed]).finally(() => clearTimeout(timer));
  };

  const starting = createWorker("eng", undefined, {
    workerPath: `${folder}/worker.min.js`,
    corePath: folder,
    langPath: folder,
    // A blob cannot load Andam's own files in every browser.
    workerBlobURL: false,
    errorHandler: (error) => fail(new Error(String(error))),
  });
  const stopped = () => {
    fail(new Error("Stopped."));
    close();
  };
  const close = () => {
    signal.removeEventListener("abort", stopped);
    starting.then((worker) => worker.terminate()).catch(() => {});
  };
  signal.addEventListener("abort", stopped);
  if (signal.aborted) stopped();

  try {
    const worker = await inTime(starting);
    // The page as one block, so a table is read across and not down.
    await inTime(worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK }));
    return {
      // One page for each photo, in the order given.
      async read(photos: Blob[]): Promise<Piece[][]> {
        const pages: Piece[][] = [];
        for (const photo of photos) {
          if (signal.aborted) throw new Error("Stopped.");
          const page = await prepare(photo);
          const { data } = await inTime(worker.recognize(page, {}, { blocks: true, text: false }));
          pages.push(piecesOf(data.blocks ?? []));
        }
        return pages;
      },
      close,
    };
  } catch (error) {
    close();
    throw error;
  }
}
