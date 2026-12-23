import { afterEach, expect, test, vi } from "vitest";
import type { Extension } from "@/lib/files";
import { canShareFile } from "./can-share";

const file = (extension: Extension | null) => ({ title: "Module 1", extension });
const share = async () => {};
afterEach(() => vi.unstubAllGlobals());

test("asks about a file by its name and type", () => {
  const canShare = vi.fn((data: ShareData) => data.files![0].type === "application/pdf");
  vi.stubGlobal("navigator", { share, canShare });
  expect(canShareFile(file("pdf"))).toBe(true);
  expect(canShareFile(file("docx"))).toBe(false);
  expect(canShare.mock.calls[0][0].files![0].name).toBe("Module 1.pdf");
});

test("Chrome says yes to a Word file, then refuses it, so it does not count as shareable", () => {
  vi.stubGlobal("navigator", { share, canShare: () => true, userAgentData: {} });
  for (const extension of ["jpg", "jpeg", "png", "webp", "gif", "pdf"] as const) {
    expect(canShareFile(file(extension)), extension).toBe(true);
  }
  for (const extension of ["doc", "docx", "ppt", "pptx", "heic", "heif", null] as const) {
    expect(canShareFile(file(extension)), String(extension)).toBe(false);
  }
});

test("Safari's own answer counts", () => {
  vi.stubGlobal("navigator", { share, canShare: () => true });
  expect(canShareFile(file("docx"))).toBe(true);
});

test("nothing goes from a browser that cannot share files", () => {
  vi.stubGlobal("navigator", {});
  expect(canShareFile(file("pdf"))).toBe(false);
});
