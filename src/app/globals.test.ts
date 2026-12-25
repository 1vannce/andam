import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { THEMES } from "@/lib/choices";
import { SUBJECT_COLORS } from "@/lib/subject-colors";

const css = readFileSync("src/app/globals.css", "utf8").replaceAll("\r\n", "\n");

type Color = [red: number, green: number, blue: number];

type Oklch = [lightness: number, chroma: number, hue: number];

// The colors, as written, in the rule whose selector list ends with `selector`.
function oklchOf(selector: string): Record<string, Oklch> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No rule for ${selector}`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)].map(
      ([, name, l, c, h]) => [name, [+l, +c, +h]],
    ),
  );
}

const colorsOf = (selector: string): Record<string, Color> =>
  Object.fromEntries(
    Object.entries(oklchOf(selector)).map(([name, value]) => [name, toLinearRgb(...value)]),
  );

// `color-mix(in oklch, top share%, below)`. A gray has no hue, so it takes the other's.
function mix(top: Oklch, below: Oklch, share: number): Color {
  const hue = (one: Oklch, other: Oklch) => (one[1] === 0 ? other[2] : one[2]);
  const [h1, h2] = [hue(top, below), hue(below, top)];
  const turn = ((h2 - h1 + 540) % 360) - 180;
  return toLinearRgb(
    top[0] * share + below[0] * (1 - share),
    top[1] * share + below[1] * (1 - share),
    h1 + turn * (1 - share),
  );
}

// https://www.w3.org/TR/css-color-4/#color-conversion-code
function toLinearRgb(l: number, c: number, h: number): Color {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (value: number) => Math.min(1, Math.max(0, value));
  return [
    clip(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short),
    clip(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short),
    clip(-0.0041960863 * long - 0.7034186147 * medium + 1.7076147010 * short),
  ];
}

const encode = (v: number) =>
  v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
const decode = (v: number) =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;

// What the eye sees when `top` is drawn over `below` at this opacity.
const over = (top: Color, below: Color, opacity: number) =>
  top.map((value, i) =>
    decode(encode(value) * opacity + encode(below[i]) * (1 - opacity)),
  ) as Color;

function contrast(one: Color, two: Color): number {
  const light = ([r, g, b]: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const [low, high] = [light(one), light(two)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const looks = THEMES.flatMap((theme) => [
  [theme, "light", `[data-theme="${theme}"]`] as const,
  [theme, "dark", `[data-theme="${theme}"]:is(.dark, .dark *)`] as const,
]);

describe("subject colors", () => {
  const subjects = Object.entries(oklchOf("@theme inline")).filter(([name]) =>
    name.startsWith("color-subject-"),
  );

  test("there is one for each of the eight", () => {
    expect(subjects.map(([name]) => name.replace("color-subject-", ""))).toEqual([
      ...SUBJECT_COLORS,
    ]);
  });

  // WCAG AA for a graphic, such as the dot: 3 against the card in every look.
  test.each(looks)("each stands out on the card in %s, %s", (_theme, _mode, selector) => {
    const card = colorsOf(selector).card;
    for (const [name, value] of subjects) {
      expect(contrast(toLinearRgb(...value), card), name).toBeGreaterThanOrEqual(3);
    }
  });
});

// `color-mix(in oklab, top share%, below)`, as `.subject-chip` mixes its colors.
function mixLab(top: Oklch, below: Oklch, share: number): Color {
  const lab = ([l, c, h]: Oklch) => [
    l,
    c * Math.cos((h * Math.PI) / 180),
    c * Math.sin((h * Math.PI) / 180),
  ];
  const [one, two] = [lab(top), lab(below)];
  const [l, a, b] = one.map((value, i) => value * share + two[i] * (1 - share));
  return toLinearRgb(l, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI);
}

test.each(looks)("a subject's icon is clear on its chip in %s, %s", (_theme, _mode, selector) => {
  const share = (rule: string) => Number(css.match(new RegExp(`${rule} \\{[^}]*currentColor (\\d+)%`))![1]) / 100;
  const { card, foreground } = oklchOf(selector);
  for (const [name, value] of Object.entries(oklchOf("@theme inline"))) {
    if (!name.startsWith("color-subject-")) continue;
    const chip = mixLab(value, card, share("\\.subject-chip"));
    const icon = mixLab(value, foreground, share("\\.subject-chip > svg"));
    expect(contrast(icon, chip), name).toBeGreaterThanOrEqual(3);
  }
});

// The dots of the week strip in src/app/(app)/(home)/today-view.tsx.
test.each(looks)("a class's dot is clear on its day in %s, %s", (_theme, _mode, selector) => {
  const share = Number(css.match(/\.class-dot \{[^}]*currentColor (\d+)%/)![1]) / 100;
  const raw = oklchOf(selector);
  const color = colorsOf(selector);
  const subjects = Object.entries(oklchOf("@theme inline")).filter(([name]) =>
    name.startsWith("color-subject-"),
  );
  for (const [name, value] of [...subjects, ["no color", raw["muted-foreground"]] as const]) {
    expect(contrast(mixLab(value, raw.foreground, share), color.muted), name).toBeGreaterThanOrEqual(3);
  }
  // Today is solid, so its dots are the ink of the main button.
  expect(css).toMatch(/\.class-dot \{\s*background: var\(--primary-foreground\);/);
  // The edge of the picked day.
  expect(contrast(color.foreground, color.muted)).toBeGreaterThanOrEqual(3);
});

describe("the type, space and corner scales", () => {
  const tokens = (name: string) =>
    [...css.matchAll(new RegExp(`--${name}-(\\w+): ([\\d.]+)rem;`, "g"))].map(
      ([, step, rem]) => [step, Number(rem) * 16],
    );

  test("there are only 7 type sizes and 4 corners", () => {
    expect(tokens("text").map(([, px]) => px)).toEqual([12, 14, 16, 20, 24, 32, 60]);
    expect(tokens("radius")).toEqual([["sm", 6], ["md", 8], ["lg", 12], ["xl", 16]]);
  });

  // A size or corner that has no token draws nothing, so it must not be written.
  const offScale = [
    /(?<![\w-])text-(lg|[45789]xl|\[\d)/,
    /(?<![\w-])rounded(-[tblrse]{1,2})?-(xs|[234]xl|\[)/,
    /(?<![\w-])rounded(?![\w-])/,
    // A gap in brackets, except the safe-area sums and the room for a form beside a list.
    /(?<![\w-])-?(?:[pm][xytrblse]?|gap(?:-[xy])?|space-[xy])-\[(?!calc|env|26rem)/,
    /(?<![\w-])font-(thin|light|medium|black)(?![\w-])/,
  ];
  // 4, 8, 12, 16, 24, 32 and 48 px. `pb-32` is not a gap: it clears the bottom bar.
  const spacing = /(?<![\w-])-?(?:[pm][xytrblse]?|gap(?:-[xy])?|space-[xy])-(\d+(?:\.\d+)?)(?![\w.])/g;
  const allowed = ["0", "1", "2", "3", "4", "6", "8", "12"];

  test("no component uses a size, gap or corner off the scales", () => {
    const found = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))
      .flatMap((name) => {
        const code = readFileSync(`src/${name}`, "utf8");
        const gaps = [...code.matchAll(spacing)].filter(
          ([used, step]) => !allowed.includes(step) && used !== "pb-32",
        );
        const others = offScale.flatMap((pattern) => code.match(pattern) ?? []);
        return [...gaps.map(([used]) => used), ...others.slice(0, 1)].map(
          (used) => `${name}: ${used}`,
        );
      });
    expect(found).toEqual([]);
  });
});

// A link that stands on its own is a button. Only a link inside a sentence is underlined,
// where the line is the one sign, without color, that the words can be tapped.
test("only links inside a sentence are underlined", () => {
  // How many each file has.
  const sentences = {
    "app/(app)/(home)/fill/[templateId]/fill-form.tsx": 1, // add in Settings
    "app/(app)/items/[itemId]/work.tsx": 2, // add in Settings, or in the subject
    "modules/study/make-from-work.tsx": 1, // open
    "lib/note-editor.ts": 1, // a link in a note
  };
  const found = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((name) => /(?<!\.test)\.tsx?$/.test(name))
    .flatMap((name) => {
      const used = readFileSync(`src/${name}`, "utf8").match(/(?<![\w-])underline(?![\w-])/g);
      return used ? [[name.replaceAll("\\", "/"), used.length]] : [];
    });
  expect(Object.fromEntries(found)).toEqual(sentences);
});

// WCAG AA: 4.5 for text, 3 for the edge of a field and the focus ring.
describe.each(looks)("%s, %s", (_theme, mode, selector) => {
  const color = colorsOf(selector);

  test.each([
    ["foreground", "background"],
    ["foreground", "card"],
    ["foreground", "muted"],
    ["muted-foreground", "background"],
    ["muted-foreground", "card"],
    ["muted-foreground", "muted"],
    ["primary-foreground", "primary"],
    ["primary", "background"],
    ["accent-foreground", "accent"],
    ["destructive", "background"],
    ["destructive", "card"],
  ])("%s text is readable on %s", (text, surface) => {
    expect(contrast(color[text], color[surface])).toBeGreaterThanOrEqual(4.5);
  });

  // The main button is solid. A hover mixes some of the pressed color in, and the ink of
  // a tap is all of it. See src/components/ui/button.tsx.
  test("the main button is readable, also when hovered or pressed", () => {
    const raw = oklchOf(selector);
    const button = readFileSync("src/components/ui/button.tsx", "utf8");
    const hover = Number(button.match(/var\(--primary-pressed\)_(\d+)%,var\(--primary\)/)![1]) / 100;
    for (const share of [0, hover, 1]) {
      const surface = mix(raw["primary-pressed"], raw.primary, share);
      expect(contrast(color["primary-foreground"], surface), `${share}`).toBeGreaterThanOrEqual(4.5);
    }
    // A tap must still show.
    expect(contrast(color["primary-pressed"], color.primary)).toBeGreaterThanOrEqual(1.4);
  });

  test("a destructive button is readable, also when hovered", () => {
    const opacity = mode === "dark" ? 0.3 : 0.2;
    const surface = over(color.destructive, color.card, opacity);
    expect(contrast(color.destructive, surface)).toBeGreaterThanOrEqual(4.5);
  });

  test("an example in an empty field is readable", () => {
    // Dark fields have a light wash. See `dark:bg-input/30` in src/components/ui/.
    const field =
      mode === "dark" ? over(color.input, color.muted, 0.3) : color.card;
    expect(contrast(color["muted-foreground"], field)).toBeGreaterThanOrEqual(4.5);
  });

  test.each(["input", "ring"])("the %s line is visible", (line) => {
    expect(contrast(color[line], color.background)).toBeGreaterThanOrEqual(3);
    expect(contrast(color[line], color.card)).toBeGreaterThanOrEqual(3);
  });
});

// "Increase contrast" in the settings of a phone or a computer.
describe("with more contrast", () => {
  const rules = css.slice(css.indexOf("@media (prefers-contrast: more)"));
  const share = (name: string) =>
    Number(rules.match(new RegExp(`--${name}: color-mix\\(in oklab, var\\(--foreground\\) (\\d+)%, var\\(--background\\)\\)`))![1]) / 100;
  const inkIn = (rule: string, name: string) => {
    const [, l, c, h] = rules.match(new RegExp(`${rule} \\{[^}]*--${name}: oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\)`))!;
    return toLinearRgb(+l, +c, +h);
  };

  test.each(looks)("side text and lines are stronger in %s, %s", (_theme, _mode, selector) => {
    const raw = oklchOf(selector);
    const color = colorsOf(selector);
    const mixed = (name: string) => mixLab(raw.foreground, raw.background, share(name));
    for (const surface of ["background", "card", "muted"]) {
      expect(contrast(mixed("muted-foreground"), color[surface]), surface).toBeGreaterThanOrEqual(7);
    }
    for (const surface of ["background", "card"]) {
      expect(contrast(mixed("input"), color[surface]), surface).toBeGreaterThanOrEqual(4.5);
      expect(contrast(mixed("border"), color[surface]), surface).toBeGreaterThanOrEqual(3);
    }
  });

  test("so are they on paper", () => {
    const { card, muted } = colorsOf(".paper");
    for (const surface of [card, muted]) {
      expect(contrast(inkIn("\\.paper", "muted-foreground"), surface)).toBeGreaterThanOrEqual(7);
    }
    expect(contrast(inkIn("\\.paper", "input"), card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(inkIn("\\.paper", "border"), card)).toBeGreaterThanOrEqual(3);
    for (const theme of THEMES) {
      for (const [name, value] of papersOf(theme)) {
        expect(contrast(inkIn("\\.colored-paper", "muted-foreground"), value), name).toBeGreaterThanOrEqual(7);
      }
    }
  });
});

// The papers of a theme: each is mixed with some of the theme's tint, and with none of it in
// black and white, which has no color of its own.
const themes: readonly string[] = THEMES;
const kept = [...css.matchAll(/--paper-keep: (\d+)%/g)].map(([, share]) => Number(share) / 100);
const tintOf = (theme: string) => {
  const rule = theme === "black-and-white" ? ':root:not([data-theme]),\n[data-theme="black-and-white"]' : `[data-theme="${theme}"]`;
  return oklchOf(rule)["paper-tint"];
};
function papersOf(theme: string): [name: string, value: Color][] {
  const share = theme === "black-and-white" ? kept[1] : kept[0];
  const raw = css.matchAll(/--paper-(\w+): color-mix\(in oklab, oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g);
  return [...raw].map(([, name, l, c, h]) => [name, mixLab([+l, +c, +h], tintOf(theme), share)]);
}

describe.each(themes)("the colored papers in %s", (theme) => {
  const papers = papersOf(theme);
  const ink = colorsOf(".colored-paper");
  const share = (pattern: RegExp) => Number(css.match(pattern)![1]) / 100;
  const washes = [
    0,
    share(/\.colored-paper:hover \{\s*--wash: color-mix\(in oklab, var\(--foreground\) (\d+)%/),
    share(/\.colored-paper:has\(a:active\) \{\s*--wash: color-mix\(in oklab, var\(--foreground\) (\d+)%/),
  ];
  const faded = share(/--fade: color-mix\(in oklab, var\(--paper-gray\) (\d+)%/);
  const gray = papers.find(([name]) => name === "gray")![1];

  // A new theme without one would show papers that clash with it.
  test("the theme has a tint", () => {
    expect(tintOf(theme)).toBeDefined();
  });

  test("there is one for each subject color, and a gray one", () => {
    expect(papers.map(([name]) => name)).toEqual([...SUBJECT_COLORS, "gray"]);
    // Without this line, `bg-paper-red` and the rest draw nothing.
    for (const [name] of papers) expect(css).toContain(`--color-paper-${name}: var(--paper-${name});`);
  });

  // A tint that is too strong would make two subjects look the same.
  test("no two papers look the same", () => {
    const levels = (color: Color) => color.map((value) => encode(value) * 255);
    for (const [i, [one, first]] of papers.entries()) {
      for (const [two, second] of papers.slice(i + 1)) {
        const [a, b] = [levels(first), levels(second)];
        expect(Math.hypot(...a.map((v, n) => v - b[n])), `${one} and ${two}`).toBeGreaterThan(14);
      }
    }
  });

  // The tour ring is drawn outside the card, on the page, not on the paper.
  test("its tour ring has the color of the look, not the ink of the paper", () => {
    expect(css).toMatch(/\.colored-paper\[data-tour-on\] \{\s*outline-color: var\(--ring\);/);
    expect(ink).not.toHaveProperty("ring");
  });

  // Also under a hover or a press, and on a class that is over.
  test("ink and side text are readable on each", () => {
    for (const [name, value] of papers) {
      for (const base of [value, over(gray, value, faded)]) {
        for (const wash of washes) {
          const surface = over(ink.foreground, base, wash);
          expect(contrast(ink.foreground, surface), name).toBeGreaterThanOrEqual(4.5);
          expect(contrast(ink["muted-foreground"], surface), name).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});

// Buttons on the character's card have their own colors, the same in every look, since a
// look's main color can be as light as the paper. See src/components/sheet-buddy.tsx.
describe("the character's card", () => {
  const color = colorsOf(".buddy-card");
  const ink = colorsOf(".colored-paper");
  // Every place it is, and its paper in black and white. In other themes it is the tint.
  const used = [
    ["app/(app)/(home)/page.tsx", "greeting", "purple"],
    ["components/empty-state.tsx", "empty", "teal"],
    ["components/finish-stamp.tsx", "finish", "yellow"],
  ];

  test.each(used)("in %s, its words, buttons and focus ring are clear", (file, place, plain) => {
    expect(readFileSync(`src/${file}`, "utf8")).toContain(`bg-buddy-${place}`);
    expect(css).toContain(`--buddy-${place}: var(--paper-${plain});`);
    expect(css).toContain(`--buddy-${place}: var(--paper-tint);`);
    expect(css).toContain(`--color-buddy-${place}: var(--buddy-${place});`);
    for (const theme of themes) {
      const surface =
        theme === "black-and-white"
          ? papersOf(theme).find(([name]) => name === plain)![1]
          : toLinearRgb(...tintOf(theme));
      for (const line of ["primary", "input", "ring"]) {
        expect(contrast(color[line], surface), `${line} in ${theme}`).toBeGreaterThanOrEqual(3);
      }
      for (const words of ["foreground", "muted-foreground"]) {
        expect(contrast(ink[words], surface), `${words} in ${theme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test("the words on its buttons are readable, also when hovered or pressed", () => {
    for (const surface of ["primary", "primary-pressed"]) {
      expect(contrast(color["primary-foreground"], color[surface])).toBeGreaterThanOrEqual(4.5);
    }
    for (const surface of ["card", "muted"]) {
      expect(contrast(ink.foreground, color[surface])).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("it is not a link, so a hover does not darken it", () => {
    expect(css).toMatch(/\.buddy-card \{[^}]*background-image: none;/);
    expect(css.indexOf(".buddy-card {")).toBeGreaterThan(css.indexOf(".colored-paper {"));
  });
});

// The paper is the same white in every look, so it is checked once.
describe("the paper", () => {
  const color = colorsOf(".paper");
  const surfaces = ["card", "muted", "blank-saved", "blank-file", "blank-result"];

  test.each(surfaces)("ink and side notes are readable on %s", (surface) => {
    expect(contrast(color.foreground, color[surface])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color["muted-foreground"], color[surface])).toBeGreaterThanOrEqual(4.5);
  });

  test("the input and ring lines are visible on it", () => {
    expect(contrast(color.input, color.card)).toBeGreaterThanOrEqual(3);
    expect(contrast(color.ring, color.card)).toBeGreaterThanOrEqual(3);
  });

  test("it is white, whatever the look", () => {
    expect(oklchOf(".paper").card).toEqual([1, 0, 0]);
  });
});
