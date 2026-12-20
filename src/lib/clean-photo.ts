// Gets a photo of a page ready for reading: how far it is tilted, then dark text on white
// paper with the shadows and the table's lines gone, since lines around a word keep the
// reader from seeing it. Works on plain arrays, so it can be tested without a browser.

export type Gray = { data: Uint8Array; width: number; height: number };

// From a canvas's red, green, blue and see-through values.
export function toGray(rgba: ArrayLike<number>, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  for (let i = 0, at = 0; i < data.length; i++, at += 4) {
    data[i] = (rgba[at] * 77 + rgba[at + 1] * 150 + rgba[at + 2] * 29) >> 8;
  }
  return { data, width, height };
}

// How light each point is beside the points around it, from 0 to 1 or a little more, so
// a shadow across the page makes no difference.
export function evenLight({ data, width, height }: Gray): Float32Array {
  const reach = Math.max(8, Math.round(width / 60));
  // The sum of everything above and left of each point, to add up any box at once. 32 bits
  // hold it for up to 16 million points, and half the memory matters on a phone.
  const sums = new Uint32Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += data[y * width + x];
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
    }
  }
  const light = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - reach);
    const bottom = Math.min(height, y + reach + 1);
    const [above, below] = [top * (width + 1), bottom * (width + 1)];
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - reach);
      const right = Math.min(width, x + reach + 1);
      const sum = sums[below + right] - sums[below + left] - sums[above + right] + sums[above + left];
      const around = sum / ((bottom - top) * (right - left));
      light[y * width + x] = around > 0 ? data[y * width + x] / around : 1;
    }
  }
  return light;
}

// 1 for each dark point. A plain loop here and below: `from` with a function takes over
// a second on a photo this big.
export function inkOf(light: Float32Array): Uint8Array {
  const ink = new Uint8Array(light.length);
  for (let i = 0; i < ink.length; i++) if (light[i] < 0.82) ink[i] = 1;
  return ink;
}

const MAX_TILT = 8;

// How many degrees the page is turned clockwise. Lines of text make the sharpest rows
// when they are level.
export function tiltOf(ink: Uint8Array, width: number, height: number): number {
  const points: number[] = [];
  // Enough points to see the lines, from the middle, away from the table under the page.
  const step = Math.max(1, Math.round(width / 600));
  for (let y = Math.round(height * 0.1); y < height * 0.9; y += step) {
    for (let x = Math.round(width * 0.1); x < width * 0.9; x += step) {
      if (ink[y * width + x]) points.push(x, y);
    }
  }
  const sharpness = (degrees: number) => {
    const slope = Math.tan((degrees * Math.PI) / 180);
    const rows = new Float64Array(Math.ceil((height + width) / step) * 2 + 2);
    for (let i = 0; i < points.length; i += 2) {
      rows[Math.round((points[i + 1] - points[i] * slope + width) / step)] += 1;
    }
    return rows.reduce((sum, count) => sum + count * count, 0);
  };
  let best = 0;
  for (const [reach, by] of [
    [MAX_TILT, 0.5],
    [0.5, 0.1],
  ]) {
    const middle = best;
    let most = -1;
    for (let d = middle - reach; d <= middle + reach + 1e-9; d += by) {
      const sharp = sharpness(d);
      if (sharp > most) [most, best] = [sharp, d];
    }
  }
  return best;
}

// Takes out straight lines much longer than any word's stroke, such as a table's
// borders. A line can be a little bent or blurry, so a point counts when one beside it,
// across the line, is dark.
export function withoutLines(ink: Uint8Array, width: number, height: number): Uint8Array {
  const clean = ink.slice();
  const long = Math.round(width / 16);
  const thick = Math.max(4, Math.round(width / 200));
  // `along` is one step on the line, and `across` one step to the line beside it.
  const sweep = (lines: number, length: number, across: number, along: number) => {
    const dark = (line: number, i: number) =>
      line >= 0 && line < lines && ink[line * across + i * along] === 1;
    for (let line = 0; line < lines; line++) {
      let start = -1;
      for (let i = 0; i <= length; i++) {
        const on = i < length && (dark(line, i) || dark(line - 1, i) || dark(line + 1, i));
        if (on && start < 0) start = i;
        if (on || start < 0) continue;
        if (i - start >= long) {
          for (let j = start; j < i; j++) {
            let [from, to] = [line, line];
            while (dark(from - 1, j)) from--;
            while (dark(to + 1, j)) to++;
            // A letter that touches the line is taller than the line.
            if (to - from >= thick) continue;
            for (let at = from; at <= to; at++) clean[at * across + j * along] = 0;
          }
        }
        start = -1;
      }
    }
  };
  sweep(height, width, width, 1);
  sweep(width, height, 1, width);
  return clean;
}

// The page in grays, with the paper white and the lines gone. Grays read better than
// only black and white.
export function cleanPage(gray: Gray): Gray {
  const { width, height } = gray;
  const light = evenLight(gray);
  const ink = inkOf(light);
  const text = withoutLines(ink, width, height);
  const data = new Uint8Array(light.length);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.max(0, Math.min(255, Math.round(((light[i] - 0.35) / 0.6) * 255)));
  }
  // A line's soft edges go with it.
  const edge = Math.max(1, Math.round(width / 1000));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!ink[i] || text[i]) continue;
      for (let dy = Math.max(-edge, -y); dy <= edge && y + dy < height; dy++) {
        for (let dx = Math.max(-edge, -x); dx <= edge && x + dx < width; dx++) {
          const near = i + dy * width + dx;
          if (!text[near]) data[near] = 255;
        }
      }
    }
  }
  return { data, width, height };
}
