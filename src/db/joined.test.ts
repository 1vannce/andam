import { expect, test, vi } from "vitest";
import { hasSeat } from "./invites";
import { hasJoined } from "./joined";

vi.mock("./invites");
vi.mock("./owner");

test("a failed check lets nobody in and keeps the user's ID out of the log", async () => {
  vi.mocked(hasSeat).mockRejectedValue(
    Object.assign(new Error("params: user-1"), { code: "08006" }),
  );
  const error = await hasJoined("user-1").catch((thrown: Error) => thrown);
  expect(error).toBeInstanceOf(Error);
  expect(String((error as Error).message)).toBe("The invite check failed. Error code 08006");
  expect((error as Error).cause).toBeUndefined();
});
