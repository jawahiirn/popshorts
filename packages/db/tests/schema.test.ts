import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "../src/test";
import { scenes, steps, user, videos } from "../src";

async function seed() {
  const db = await createTestDb();
  await db.insert(user).values({ id: "u1", name: "A", email: "a@example.com" });
  const [v] = await db.insert(videos).values({ ownerId: "u1", title: "t", topic: "x", kind: "bedtime", style: "comic", seconds: 15 }).returning();
  return { db, v };
}

describe("schema", () => {
  it("applies the migrations and stores a video with its scenes and steps", async () => {
    const { db, v } = await seed();
    await db.insert(scenes).values({ videoId: v.id, index: 1, line: "Hello there." });
    await db.insert(steps).values([{ videoId: v.id, kind: "script", scene: null }, { videoId: v.id, kind: "voice", scene: 1 }]);
    expect(await db.select().from(steps).where(eq(steps.videoId, v.id))).toHaveLength(2);
    expect(v.status).toBe("making");
  });

  it("allows one script step per video, even though its scene is null", async () => {
    const { db, v } = await seed();
    await db.insert(steps).values({ videoId: v.id, kind: "script", scene: null });
    await expect(db.insert(steps).values({ videoId: v.id, kind: "script", scene: null })).rejects.toThrow();
  });

  it("deletes a video's scenes and steps with it, and a user's videos with them", async () => {
    const { db, v } = await seed();
    await db.insert(scenes).values({ videoId: v.id, index: 1, line: "x" });
    await db.insert(steps).values({ videoId: v.id, kind: "script", scene: null });
    await db.delete(user).where(eq(user.id, "u1"));
    expect(await db.select().from(videos)).toHaveLength(0);
    expect(await db.select().from(scenes)).toHaveLength(0);
    expect(await db.select().from(steps)).toHaveLength(0);
  });
});
