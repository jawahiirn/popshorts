import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@popshorts/db/test";
import { listVideos, user, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

let db: Db;
let current: { id: string; name: string; email: string } | null = null;
vi.mock("../lib/db", () => ({ getDb: () => db }));
vi.mock("../lib/session", () => ({
  requireUser: async () => {
    if (!current) throw new Error("NEXT_REDIRECT /sign-in");
    return current;
  },
}));

beforeEach(async () => {
  db = await createTestDb();
  await db.insert(user).values([
    { id: "alice", name: "Alice", email: "alice@example.com" },
    { id: "bob", name: "Bob", email: "bob@example.com" },
  ]);
  await db.insert(videos).values({ id: "11111111-1111-4111-8111-111111111111", ownerId: "alice", title: "Mine", topic: "x", kind: "comedy", style: "comic", seconds: 15 });
  current = null;
});

describe("server actions", () => {
  it("refuse a signed-out request and change nothing", async () => {
    const { deleteVideo } = await import("../app/actions");
    await expect(deleteVideo("11111111-1111-4111-8111-111111111111")).rejects.toThrow("NEXT_REDIRECT /sign-in");
    expect(await listVideos(db, "alice")).toHaveLength(1);
  });
  it("refuse another user's video", async () => {
    const { deleteVideo } = await import("../app/actions");
    current = { id: "bob", name: "Bob", email: "bob@example.com" };
    expect(await deleteVideo("11111111-1111-4111-8111-111111111111")).toEqual({ deleted: false });
    expect(await listVideos(db, "alice")).toHaveLength(1);
  });
  it("let the owner delete", async () => {
    const { deleteVideo } = await import("../app/actions");
    current = { id: "alice", name: "Alice", email: "alice@example.com" };
    expect(await deleteVideo("11111111-1111-4111-8111-111111111111")).toEqual({ deleted: true });
    expect(await listVideos(db, "alice")).toHaveLength(0);
  });
});
