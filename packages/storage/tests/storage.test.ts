import { describe, expect, it } from "vitest";
import { memoryStorage, r2Storage } from "../src";

describe("storage", () => {
  it("memory storage keeps and returns files", async () => {
    const s = memoryStorage();
    await s.put("a/b.txt", new Uint8Array([1, 2, 3]), "text/plain");
    expect([...(await s.get("a/b.txt"))]).toEqual([1, 2, 3]);
    expect(s.keys()).toEqual(["a/b.txt"]);
    await expect(s.get("nope")).rejects.toThrow();
  });
  it("R2 storage names the missing variables, never values", () => {
    expect(() => r2Storage({ R2_BUCKET: "x" })).toThrow("R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY");
  });
});

describe("removing a video's files", () => {
  it("removes only that prefix, and refuses an empty one", async () => {
    const s = memoryStorage();
    await s.put("videos/a/1", new Uint8Array(1), "x");
    await s.put("videos/b/1", new Uint8Array(1), "x");
    await s.removeAll("videos/a/");
    expect(s.keys()).toEqual(["videos/b/1"]);
    await expect(s.removeAll("")).rejects.toThrow();
  });
});
