import { runInNewContext } from "node:vm";
import { expect, test } from "vitest";
import { LOOK_SCRIPT } from "./look";

// Runs the <head> script in a made-up browser.
function load({ cookie = "", deviceIsDark = false } = {}) {
  const classes = new Set<string>();
  const root = {
    dataset: {} as Record<string, string>,
    classList: {
      toggle: (name: string, on: boolean) =>
        on ? classes.add(name) : classes.delete(name),
    },
  };
  const device = {
    matches: deviceIsDark,
    onChange: () => {},
    addEventListener: (_type: string, listener: () => void) => {
      device.onChange = listener;
    },
  };
  const document = {
    documentElement: root,
    cookie,
    body: {},
    querySelector: () => ({}),
  };
  const window = {} as { setLook: (value: string) => void };
  runInNewContext(LOOK_SCRIPT, {
    document,
    window,
    matchMedia: () => device,
    addEventListener: () => {},
    getComputedStyle: () => ({}),
  });
  return {
    look: () => [root.dataset.theme, classes.has("dark") ? "dark" : "light"],
    cookie: () => document.cookie,
    setLook: window.setLook,
    setDeviceDark: (dark: boolean) => {
      device.matches = dark;
      device.onChange();
    },
  };
}

test("a device with no saved look gets black and white, in the device's mode", () => {
  expect(load().look()).toEqual(["black-and-white", "light"]);
  expect(load({ deviceIsDark: true }).look()).toEqual(["black-and-white", "dark"]);
});

test("the saved look wins over the device", () => {
  const cookie = "other=1; andam-look=pink.light; more=2";
  expect(load({ cookie, deviceIsDark: true }).look()).toEqual(["pink", "light"]);
});

test.each(["red.dark", "pink", "pink.night", ".", "pink.dark.x<script>"])(
  "a broken saved look (%s) never reaches the page as is",
  (value) => {
    const [theme, mode] = load({ cookie: `andam-look=${value}` }).look();
    expect(["black-and-white", "pink"]).toContain(theme);
    expect(["light", "dark"]).toContain(mode);
  },
);

test("setLook changes the page at once and remembers it", () => {
  const page = load();
  page.setLook("green.dark");
  expect(page.look()).toEqual(["green", "dark"]);
  expect(page.cookie()).toMatch(/^andam-look=green\.dark; path=\/; max-age=\d+/);
});

test("only a look that follows the device changes with it", () => {
  const page = load({ cookie: "andam-look=lavender.system" });
  page.setDeviceDark(true);
  expect(page.look()).toEqual(["lavender", "dark"]);
  page.setLook("lavender.light");
  page.setDeviceDark(true);
  expect(page.look()).toEqual(["lavender", "light"]);
});
