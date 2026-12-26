import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "@popshorts/db/test";
import { steps, user, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

let db: Db;
let current: { id: string; name: string; email: string } | null = null;
const started: string[] = [];
let startFails = false;
vi.mock("../lib/db", () => ({ getDb: () => db }));
vi.mock("../lib/storage", () => ({ sign: async (k: string) => `https://files.test/${k}` }));
vi.mock("../lib/trigger", () => ({
  startMaking: async (id: string, key: string) => {
    if (startFails) throw new Error("no worker");
    started.push(`${id}|${key}`);
    return "run_1";
  },
}));
vi.mock("../lib/session", () => ({
  requireUser: async () => {
    if (!current) throw new Error("NEXT_REDIRECT /sign-in");
    return current;
  },
}));

const alice = { id: "alice", name: "Alice", email: "alice@example.com" };
const bob = { id: "bob", name: "Bob", email: "bob@example.com" };
const input = { topic: "a lighthouse keeper", kind: "bedtime", style: "comic", seconds: 15 };

beforeEach(async () => {
  db = await createTestDb();
  await db.insert(user).values([alice, bob]);
  current = alice;
  started.length = 0;
  startFails = false;
});

describe("create", () => {
  it("refuses a signed-out request", async () => {
    const { createVideoAction } = await import("../app/actions");
    current = null;
    await expect(createVideoAction(input)).rejects.toThrow("NEXT_REDIRECT");
    expect(await db.select().from(videos)).toHaveLength(0);
  });
  it("saves the video with all its steps and starts one run keyed on the video", async () => {
    const { createVideoAction } = await import("../app/actions");
    const res = await createVideoAction(input);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(await db.select().from(steps).where(eq(steps.videoId, res.id))).toHaveLength(1 + 3 * 3 + 1);
    expect(started).toEqual([`${res.id}|${res.id}`]);
    expect((await db.select().from(videos))[0].runId).toBe("run_1");
  });
  it("says what is wrong with the input", async () => {
    const { createVideoAction } = await import("../app/actions");
    expect(await createVideoAction({ ...input, topic: "" })).toMatchObject({ ok: false });
  });
  it("shows a start failure on the video instead of leaving it spinning", async () => {
    const { createVideoAction } = await import("../app/actions");
    startFails = true;
    const res = await createVideoAction(input);
    expect(res.ok).toBe(true);
    const [v] = await db.select().from(videos);
    expect(v.status).toBe("failed");
    expect((await db.select().from(steps)).filter((s) => s.status === "failed")).toHaveLength(1);
  });
});

describe("watching and retrying", () => {
  async function failedVideo() {
    const { createVideoAction } = await import("../app/actions");
    startFails = true;
    const res = await createVideoAction(input);
    startFails = false;
    started.length = 0;
    if (!res.ok) throw new Error("setup");
    return res.id;
  }
  it("shows a video only to its owner", async () => {
    const { getVideoViewAction } = await import("../app/actions");
    const id = await failedVideo();
    expect((await getVideoViewAction(id))?.failure?.sceneIndex).toBe(0);
    current = bob;
    expect(await getVideoViewAction(id)).toBeNull();
  });
  it("lets only the owner retry, and starts a new run", async () => {
    const { retryVideoAction } = await import("../app/actions");
    const id = await failedVideo();
    current = bob;
    expect(await retryVideoAction(id)).toMatchObject({ ok: false });
    expect(started).toEqual([]);
    current = alice;
    expect(await retryVideoAction(id)).toEqual({ ok: true });
    expect(started).toHaveLength(1);
    expect((await db.select().from(videos))[0].status).toBe("making");
  });
  it("will not retry a video that is not failed", async () => {
    const { retryVideoAction } = await import("../app/actions");
    const id = await failedVideo();
    await retryVideoAction(id);
    expect(await retryVideoAction(id)).toMatchObject({ ok: false }); // already making
  });
});
