import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { clearDrafts } from "./device-store";
import { askForAccount, dropDrivePass, drivePass, drivePrompt, keepDrivePass } from "./drive-pass";
import { loadDriveFile } from "./drive";
import { driveExtension, driveLink } from "./drive-types";

const answer = vi.fn();
beforeEach(() => {
  answer.mockReset().mockImplementation(async () => new Response("x"));
  vi.stubGlobal("fetch", answer);
  keepDrivePass("pass", 3600);
});
afterEach(() => {
  dropDrivePass();
  vi.unstubAllGlobals();
});

test("a Google Doc becomes a PDF, and other files keep their type", () => {
  expect(driveExtension("application/vnd.google-apps.document")).toBe("pdf");
  expect(driveExtension("application/pdf")).toBe("pdf");
  expect(driveExtension("application/zip")).toBeNull();
  expect(driveLink("a&b")).toBe("https://drive.google.com/open?id=a%26b");
});

describe("getting a file from Drive", () => {
  test("downloads a file, and exports a Google Doc", async () => {
    await loadDriveFile({ id: "1", type: "application/pdf" });
    await loadDriveFile({ id: "2", type: "application/vnd.google-apps.document" });
    expect(answer.mock.calls).toEqual([
      ["https://www.googleapis.com/drive/v3/files/1?alt=media&supportsAllDrives=true", { headers: { authorization: "Bearer pass" } }],
      ["https://www.googleapis.com/drive/v3/files/2/export?mimeType=application%2Fpdf", { headers: { authorization: "Bearer pass" } }],
    ]);
  });

  test.each([
    [404, "gone", "pass"],
    [401, "failed", undefined],
    [500, "failed", "pass"],
  ])("a %s is %s", async (status, problem, pass) => {
    answer.mockResolvedValue(new Response("", { status }));
    await expect(loadDriveFile({ id: "1", type: "application/pdf" })).rejects.toMatchObject({ problem });
    expect(drivePass()).toBe(pass);
  });
});

test("after a file is not found, the next window lets the user pick the account", () => {
  expect(drivePrompt()).toBe("");
  askForAccount();
  expect(drivePass()).toBeUndefined();
  expect(drivePrompt()).toBe("select_account");
  keepDrivePass("other", 3600);
  expect(drivePrompt()).toBe("");
});

test("the pass ends before Google's does, and sign-out drops it", () => {
  keepDrivePass("short", 30);
  expect(drivePass()).toBeUndefined();
  keepDrivePass("pass", 3600);
  clearDrafts();
  expect(drivePass()).toBeUndefined();
});
