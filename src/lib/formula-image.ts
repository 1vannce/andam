import { formulaSvg, measure, type Formulas } from "./formulas";

// Formulas as pictures for the Word file, made in the browser. Word shows the SVG, sharp
// at any size. Older Word shows the PNG made from it. Loaded only when a download starts.

export type FormulaPicture = {
  svg: Uint8Array;
  png: Uint8Array;
  // In pixels at 96 to an inch, as Word sizes pictures.
  width: number;
  height: number;
  // How far below the line the formula reaches, in points.
  descent: number;
};
export type FormulaPictures = Map<string, FormulaPicture>;

// The Word file's text is 12 points: 16 pixels.
export const WORD_EM = 16;
// The PNG has this many pixels for each one in Word, so it stays sharp when printed.
const SHARPNESS = 4;

export async function formulaPictures(formulas: Formulas): Promise<FormulaPictures> {
  const pictures: FormulaPictures = new Map();
  for (const [key, formula] of Object.entries(formulas)) {
    const { width, ascent, descent } = measure(formula);
    const svg = formulaSvg(formula, { em: WORD_EM, color: "#000000" });
    try {
      pictures.set(key, {
        svg: new TextEncoder().encode(svg),
        png: await toPng(formulaSvg(formula, { em: WORD_EM * SHARPNESS, color: "#000000" })),
        width: width * WORD_EM,
        height: (ascent + descent) * WORD_EM,
        descent: descent * 12,
      });
    } catch {
      // The formula shows as typed instead.
    }
  }
  return pictures;
}

async function toPng(svg: string): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(image.naturalWidth));
    canvas.height = Math.max(1, Math.ceil(image.naturalHeight));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
    if (!png) throw new Error("The formula was not drawn.");
    return new Uint8Array(await png.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}
