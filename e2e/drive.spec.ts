import type { Page } from "@playwright/test";
import { expect, openFormat, test } from "./fixtures";

// Google's sign-in window, its picker and Drive, all stood in for. What the picker gives and
// whether the user agrees is set on `window.google_test` by each test.
type Google = {
  consent: "yes" | "no" | "blocked";
  picks: { id: string; name: string; mimeType: string }[];
  asked: string[];
  // Keeps the picker open, as a window that is put on the page the way Google does it.
  stays?: boolean;
};
const SIGN_IN = `
  window.google = { ...window.google, accounts: { oauth2: { initTokenClient: (options) => ({
    requestAccessToken() {
      window.google_test.asked.push(options.scope);
      const { consent } = window.google_test;
      if (consent === "blocked") return options.error_callback({ type: "popup_failed_to_open" });
      if (consent === "no") return options.error_callback({ type: "popup_closed" });
      options.callback({ access_token: "pass", expires_in: 3599, scope: options.scope });
    },
  }) } } };`;
const PICKER = `
  window.gapi = { load(name, { callback }) {
    class View { setMimeTypes() { return this; } setIncludeFolders() { return this; } }
    class Builder {
      addView() { return this; } enableFeature() { return this; } setMaxItems() { return this; }
      setDeveloperKey() { return this; }
      setSize(width, height) { this.size = [width, height]; return this; }
      setAppId(id) { this.app = id; return this; }
      setOAuthToken(token) { this.token = token; return this; }
      setCallback(callback) { this.callback = callback; return this; }
      build() { return { setVisible: (on) => {
        if (!on) return document.querySelector(".picker").remove();
        if (this.app !== "123" || this.token !== "pass") throw new Error("Wrong set-up");
        const { picks, stays } = window.google_test;
        this.callback({ action: "loaded" });
        if (stays) {
          const box = document.createElement("div");
          box.className = "picker";
          box.tabIndex = 0;
          box.setAttribute("role", "dialog");
          const [width, height] = [Math.min(this.size[0], 1051), Math.min(this.size[1], 650)];
          box.innerHTML = '<button style="width:' + width + "px;height:" + height + 'px">Close</button>';
          box.onclick = () => { box.remove(); this.callback({ action: "cancel" }); };
          const top = scrollY + (innerHeight - height) / 2;
          document.body.append(box);
          // Focused first. Its place on the page comes later, with Google's styles.
          box.focus();
          box.classList.add("picker-dialog");
          box.style.cssText = "position: absolute; left: 0; top: " + top + "px";
          return;
        }
        this.callback(picks.length ? { action: "picked", docs: picks } : { action: "cancel" });
      } }; }
    }
    window.google = { ...window.google, picker: { DocsView: View, PickerBuilder: Builder,
      Feature: { MULTISELECT_ENABLED: "multi" }, Action: { PICKED: "picked", CANCEL: "cancel" } } };
    callback();
  } };`;

async function standInForGoogle(page: Page) {
  const seen: string[] = [];
  const js = (body: string) => ({ contentType: "text/javascript", body });
  await page.route("https://accounts.google.com/**", (route) => {
    seen.push(route.request().url());
    return route.fulfill(js(SIGN_IN));
  });
  await page.route("https://apis.google.com/**", (route) => {
    seen.push(route.request().url());
    return route.fulfill(js(PICKER));
  });
  await page.addInitScript(() => {
    Object.assign(window, { google_test: { consent: "yes", picks: [], asked: [] } });
  });
  return seen;
}
const set = (page: Page, change: Partial<Google>) =>
  page.evaluate(
    (values) => void Object.assign((window as unknown as { google_test: object }).google_test, values),
    change,
  );
const MODULE = { id: "drive-module", name: "Module 1.pdf", mimeType: "application/pdf" };
const ESSAY = {
  id: "drive-essay",
  name: "Group essay",
  mimeType: "application/vnd.google-apps.document",
};
const openSubject = async (page: Page) => {
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sample Biology" })).toBeVisible();
};
const add = (page: Page) => page.getByRole("button", { name: "Add from Google Drive" }).click();

test("a Drive file is added as a link, takes no storage, and only the link is deleted", async ({
  home: page,
}) => {
  const seen = await standInForGoogle(page);
  await openSubject(page);
  // Nothing of Google's loads before the tap.
  expect(seen).toEqual([]);
  await set(page, { picks: [MODULE, ESSAY] });
  await add(page);
  await expect(page.getByText("2 files added.")).toBeVisible();
  expect(
    await page.evaluate(() => (window as unknown as { google_test: Google }).google_test.asked),
  ).toEqual(["https://www.googleapis.com/auth/drive.file"]);

  const link = page.getByRole("link", { name: /Module 1\.pdf/ });
  await expect(link).toContainText("In your Google Drive.");
  const response = await page.request.get((await link.getAttribute("href"))!, { maxRedirects: 0 });
  expect(response.headers().location).toBe("https://drive.google.com/open?id=drive-module");

  await page.getByRole("button", { name: "Delete: Module 1.pdf" }).click();
  await page.getByRole("button", { name: /^Yes, delete it/ }).click();
  await expect(link).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Group essay/ })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByText("0 of 30 MB used")).toBeVisible();
});

test("Google's file window opens on the screen, and the page does not jump", async ({
  home: page,
}) => {
  await standInForGoogle(page);
  await openSubject(page);
  await set(page, { stays: true });
  const button = page.getByRole("button", { name: "Add from Google Drive" });
  await button.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await button.click();
  const box = page.getByRole("dialog");
  await expect(box).toBeInViewport({ ratio: 0.98 });
  expect(await page.evaluate(() => scrollY)).toBe(before);
  // Nearly the whole width of a phone.
  const { width, height } = page.viewportSize()!;
  const size = (await box.boundingBox())!;
  expect(size.width).toBeGreaterThanOrEqual(Math.min(width, 1051) - 3);
  expect(size.height).toBeGreaterThanOrEqual(Math.min(height - 56, 650) - 3);
  // A phone turned on its side: the window stays on the screen, and scrolls.
  await page.setViewportSize({ width: 800, height: 360 });
  await expect(box).toBeInViewport({ ratio: 0.98 });
  expect(await box.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await box.getByRole("button", { name: "Close" }).click();
  await expect(button).toBeEnabled();

  // Andam's own way out, for when Google's window shows a sign-in page with none.
  const close = page.getByRole("button", { name: "Close Google Drive" });
  await expect(close).toHaveCount(0);
  await button.click();
  await expect(box).toBeVisible();
  await close.click();
  await expect(box).toHaveCount(0);
  await expect(close).toHaveCount(0);
  await expect(button).toBeEnabled();

  // Leaving the page closes it too.
  await button.click();
  await expect(box).toBeVisible();
  await page.goBack();
  await expect(box).toHaveCount(0);
});

test("closing Google's windows or a blocked one changes nothing", async ({ home: page }) => {
  await standInForGoogle(page);
  await openSubject(page);
  await set(page, { consent: "no", picks: [MODULE] });
  await add(page);
  await expect(page.getByText("Google Drive was closed before it was done.")).toBeVisible();
  await set(page, { consent: "blocked" });
  await add(page);
  await expect(page.getByText("Tap the button once more.")).toBeVisible();
  await set(page, { consent: "yes", picks: [] });
  await add(page);
  await expect(page.getByText("Tap the button once more.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add from Google Drive" })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("link", { name: /Module 1\.pdf/ })).toHaveCount(0);
});

test("a Drive file goes into the one PDF, and one that is gone can be removed", async ({
  home: page,
}) => {
  await standInForGoogle(page);
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.addPage();
  const body = Buffer.from(await doc.save());
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  await page.route("https://www.googleapis.com/**", (route) =>
    route.request().url().includes("drive-essay/export")
      ? route.fulfill({ body, headers: cors, contentType: "application/pdf" })
      : route.fulfill({ status: 404, headers: cors }),
  );
  await openSubject(page);
  await set(page, { picks: [MODULE, ESSAY] });
  await add(page);
  await expect(page.getByText("2 files added.")).toBeVisible();

  await openFormat(page, /^Simple notes/);
  await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
  await page.getByLabel("What do you need made?").fill("Summarize these");
  await page.getByRole("checkbox", { name: /Group essay/ }).check();
  await page.getByRole("button", { name: "Check and send" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Make one PDF" }).click();
  await download;
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("checkbox", { name: /Module 1/ }).check();
  await page.getByRole("button", { name: "Check and send" }).click();
  await page.getByRole("button", { name: "Make one PDF" }).click();
  await expect(page.getByText("Andam cannot get Module 1.pdf from your Drive.")).toBeVisible();
  await page.getByRole("button", { name: "Remove the link to Module 1.pdf" }).click();
  await expect(page.getByText("Andam cannot get Module 1.pdf from your Drive.")).toHaveCount(0);
  // The screen stays open with the rest, and the file is off the list behind it.
  await expect(page.getByRole("heading", { name: "What you will send" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: /Group essay/ })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /Module 1/ })).toHaveCount(0);
});
