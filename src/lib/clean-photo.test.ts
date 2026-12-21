import { expect, test } from "vitest";
import { cleanPage, evenLight, inkOf, tiltOf, toGray } from "./clean-photo";

const [WIDTH, HEIGHT] = [800, 600];
// A page where `dark` says which points are ink, getting darker to the right.
function page(dark: (x: number, y: number) => boolean) {
  const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const light = 240 - (x / WIDTH) * 140;
      rgba.fill(dark(x, y) ? light * 0.3 : light, (y * WIDTH + x) * 4, (y * WIDTH + x) * 4 + 3);
    }
  }
  return toGray(rgba, WIDTH, HEIGHT);
}
// Words of about 40 points, in rows 30 apart, on a page turned by `degrees`.
const words = (degrees: number) => (x: number, y: number) => {
  const level = y - (x - WIDTH / 2) * Math.tan((degrees * Math.PI) / 180);
  return ((level % 30) + 30) % 30 < 8 && x % 55 < 40 && x % 8 < 5;
};

test("finds how far a page is tilted, either way", () => {
  for (const degrees of [0, 3, -6]) {
    const ink = inkOf(evenLight(page(words(degrees))));
    expect(tiltOf(ink, WIDTH, HEIGHT)).toBeCloseTo(degrees, 0);
  }
});

test("takes out a table's lines and the shadow, and keeps the words", () => {
  const inLine = (x: number, y: number) => y === 301 || y === 302 || x === 410 || x === 411;
  const inWord = (x: number, y: number) =>
    y >= 320 && y < 330 && x >= 100 && x < 700 && x % 12 < 4 && !inLine(x - 4, y) && !inLine(x, y);
  const { data } = cleanPage(page((x, y) => inLine(x, y) || inWord(x, y)));
  const at = (x: number, y: number) => data[y * WIDTH + x];
  for (const [x, y] of [
    [50, 301],
    [750, 302],
    [410, 50],
    [411, 500],
  ]) {
    expect(at(x, y), `line at ${x}, ${y}`).toBe(255);
  }
  // The dark side of the page is as white as the light one.
  expect(at(20, 100)).toBe(255);
  expect(at(780, 100)).toBe(255);
  expect(at(109, 325)).toBeLessThan(60);
  expect(at(685, 325)).toBeLessThan(60);
});

test("a blank page stays blank", () => {
  expect(new Set(cleanPage(page(() => false)).data)).toEqual(new Set([255]));
});
