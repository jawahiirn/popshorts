import { describe, expect, it } from "vitest";
import { createTestDb } from "../src/test";
import { deleteVideoFor, getVideoFor, listVideos, user, videos } from "../src";

async function seed() {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "alice", name: "Alice", email: "alice@example.com" },
    { id: "bob", name: "Bob", email: "bob@example.com" },
  ]);
  const [v] = await db.insert(videos).values({ ownerId: "alice", title: "Alice's", topic: "x", kind: "comedy", style: "comic", seconds: 15 }).returning();
  return { db, v };
}

describe("ownership", () => {
  it("lists only the owner's videos", async () => {
    const { db } = await seed();
    expect(await listVideos(db, "alice")).toHaveLength(1);
    expect(await listVideos(db, "bob")).toHaveLength(0);
  });
  it("refuses another user's video, the same as one that does not exist", async () => {
    const { db, v } = await seed();
    expect(await getVideoFor(db, "alice", v.id)).not.toBeNull();
    expect(await getVideoFor(db, "bob", v.id)).toBeNull();
    expect(await getVideoFor(db, "bob", "00000000-0000-4000-8000-000000000000")).toBeNull();
    expect(await getVideoFor(db, "alice", "not-an-id")).toBeNull();
  });
  it("does not let another user delete it", async () => {
    const { db, v } = await seed();
    expect(await deleteVideoFor(db, "bob", v.id)).toBe(false);
    expect(await listVideos(db, "alice")).toHaveLength(1);
    expect(await deleteVideoFor(db, "alice", v.id)).toBe(true);
    expect(await listVideos(db, "alice")).toHaveLength(0);
  });
});
