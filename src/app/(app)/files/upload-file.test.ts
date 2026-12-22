import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { dropUpload, finishUpload, startUpload } from "./actions";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { uploadFile } from "./upload-file";

vi.mock("./actions");
vi.mock("@/lib/shrink-photo");

let answer: number | "offline";
let sent: { url: string; form: FormData }[];

// Only what `uploadFile` uses of the browser's own request.
class FakeRequest {
  upload: { onprogress?: (event: object) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  status = 0;
  url = "";
  open(_method: string, url: string) {
    this.url = url;
  }
  send(form: FormData) {
    sent.push({ url: this.url, form });
    this.upload.onprogress?.({ loaded: 1, total: 2 });
    if (answer === "offline") return this.onerror?.();
    this.status = answer;
    this.onload?.();
  }
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("XMLHttpRequest", FakeRequest);
  answer = 200;
  sent = [];
  vi.mocked(shrinkPhoto).mockImplementation(async (file) => file);
  vi.mocked(startUpload).mockResolvedValue({ url: "https://storage/x", path: "me/x.heic" });
  vi.mocked(finishUpload).mockResolvedValue({ id: "new-row" });
  vi.mocked(dropUpload).mockResolvedValue({ saved: false });
});
afterEach(() => vi.unstubAllGlobals());

const photo = new File(["photo"], "IMG 1.HEIC");
const CAN_RETRY = { error: expect.any(String), canRetry: true };

test("sends the file with its type and progress, then saves the row", async () => {
  const onProgress = vi.fn();
  // With the new row's ID, so a photo can be placed in saved work.
  expect(await uploadFile(photo, "space", onProgress)).toEqual({ id: "new-row" });
  const file = sent[0].form.get("") as File;
  expect(file.type).toBe("image/heic");
  expect(await file.text()).toBe("photo");
  expect(onProgress).toHaveBeenCalledWith(50);
  expect(finishUpload).toHaveBeenCalledWith({
    path: "me/x.heic",
    title: "IMG 1.HEIC",
    spaceId: "space",
  });
  expect(dropUpload).not.toHaveBeenCalled();
});

test("a wrong type is refused before anything is sent", async () => {
  const result = await uploadFile(new File(["x"], "a.zip"), "space", () => {});
  expect(result).toEqual({ error: expect.any(String) });
  expect(startUpload).not.toHaveBeenCalled();
});

test.each([
  ["Storage refuses the file", false, () => void (answer = 400)],
  ["the connection is lost while sending", true, () => void (answer = "offline")],
  ["the row is not saved", false, () => void vi.mocked(finishUpload).mockResolvedValue({ error: "No" })],
  ["the connection is lost while saving", true, () => void vi.mocked(finishUpload).mockRejectedValue(new Error())],
])("cleans up when %s", async (_case, isConnection, breakIt) => {
  breakIt();
  const result = await uploadFile(photo, "space", () => {});
  expect(result).toEqual(CAN_RETRY);
  // Only a lost connection is blamed on the connection.
  expect(/connection/.test(result.error!)).toBe(isConnection);
  expect(dropUpload).toHaveBeenCalledWith({ path: "me/x.heic" });
});

test("counts as added when only the answer was lost", async () => {
  vi.mocked(finishUpload).mockRejectedValue(new Error());
  vi.mocked(dropUpload).mockResolvedValue({ saved: true });
  // Its ID is lost with the answer.
  expect(await uploadFile(photo, "space", () => {})).toStrictEqual({});
});

test("reports an error when cleaning up fails too", async () => {
  answer = "offline";
  vi.mocked(dropUpload).mockRejectedValue(new Error());
  expect(await uploadFile(photo, "space", () => {})).toEqual(CAN_RETRY);
});

test("sends the smaller copy of a photo, and other files as they are", async () => {
  const small = new File(["small"], "IMG 1.jpg", { type: "image/jpeg" });
  vi.mocked(shrinkPhoto).mockResolvedValue(small);
  await uploadFile(photo, "space", () => {});
  expect(startUpload).toHaveBeenCalledWith({ extension: "jpg", size: 5 });
  expect(finishUpload).toHaveBeenCalledWith(expect.objectContaining({ title: "IMG 1.jpg" }));
  for (const name of ["a.pdf", "a.gif", "a.docx"]) {
    await uploadFile(new File(["as it is"], name), "space", () => {});
  }
  expect(shrinkPhoto).toHaveBeenCalledOnce();
});

test("says when the file did not fit, and deletes it", async () => {
  vi.mocked(finishUpload).mockResolvedValue({ error: "No room", space: { used: 2, limit: 1 } });
  expect(await uploadFile(photo, "space", () => {})).toEqual({ error: "No room", canRetry: true });
  expect(dropUpload).toHaveBeenCalled();
});
