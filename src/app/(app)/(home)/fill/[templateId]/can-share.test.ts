import { afterEach, expect, test, vi } from "vitest";
import type { Extension } from "@/lib/files";
import { canShareFile, sortForShare, tooBigToShare } from "./can-share";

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

const MB = 1024 * 1024;

test("Chrome takes 10 files and 50 MB in one share", () => {
  vi.stubGlobal("navigator", { share, canShare: () => true, userAgentData: {} });
  const pdfs = Array.from({ length: 12 }, (_, n) => ({
    title: `Module ${n + 1}`,
    extension: "pdf" as const,
  }));
  const sheet = { title: "Sheet", extension: "docx" as const };
  expect(sortForShare(pdfs.slice(0, 10)).over).toEqual([]);
  expect(sortForShare([sheet, ...pdfs])).toEqual({
    going: pdfs.slice(0, 10),
    over: pdfs.slice(10),
    refused: [sheet],
  });
  expect(tooBigToShare([{ size: 20 * MB }, { size: 30 * MB }])).toBe(false);
  expect(tooBigToShare([{ size: 20 * MB }, { size: 30 * MB + 1 }])).toBe(true);
});

test("no limit is made up for another browser", () => {
  vi.stubGlobal("navigator", { share, canShare: () => true });
  const pdfs = Array.from({ length: 12 }, () => file("pdf"));
  expect(sortForShare(pdfs)).toEqual({ going: pdfs, over: [], refused: [] });
  expect(tooBigToShare([{ size: 60 * MB }])).toBe(false);
});
