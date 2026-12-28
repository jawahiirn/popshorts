import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@popshorts/db/test";
import { user, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { memoryStorage } from "@popshorts/storage";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

let db: Db;
let files = memoryStorage();
let current: { id: string; name: string; email: string } | null = null;
vi.mock("../lib/db", () => ({ getDb: () => db }));
vi.mock("../lib/storage", () => ({ sign: async (k: string) => `https://files.test/${k}`, getStorage: () => files }));
vi.mock("../lib/trigger", () => ({ startMaking: async () => "run_1" }));
vi.mock("../lib/session", () => ({
  getUser: async () => current,
  requireUser: async () => {
    if (!current) throw new Error("NEXT_REDIRECT /sign-in");
    return current;
  },
}));

const alice = { id: "alice", name: "Alice", email: "alice@example.com" };
const bob = { id: "bob", name: "Bob", email: "bob@example.com" };
const input = { topic: "a lighthouse keeper", kind: "bedtime", style: "comic", seconds: 60 };

beforeEach(async () => {
  db = await createTestDb();
  files = memoryStorage();
  await db.insert(user).values([alice, bob]);
  current = alice;
});

async function readyVideo() {
  const [v] = await db.insert(videos).values({ ownerId: "alice", title: "The Sea's Reply!", topic: "x", kind: "bedtime", style: "comic", seconds: 15, status: "ready", outputKey: "videos/x/final.mp4" }).returning();
  await files.put(`videos/${v.id}/final.mp4`, new Uint8Array(1), "video/mp4");
  return v.id;
}
const download = async (id: string) => {
  const { GET } = await import("../app/videos/[id]/download/route");
  return GET(new Request("http://x"), { params: Promise.resolve({ id }) });
};

describe("download", () => {
  it("sends only the owner to a link that saves the file under its title", async () => {
    const id = await readyVideo();
    const res = await download(id);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("download=the-sea-s-reply.mp4");
    current = bob;
    expect((await download(id)).status).toBe(404);
    current = null;
    expect((await download(id)).status).toBe(404);
  });
});

describe("delete", () => {
  it("removes the files for the owner, and nothing for anyone else", async () => {
    const { deleteVideo } = await import("../app/actions");
    const id = await readyVideo();
    current = bob;
    expect(await deleteVideo(id)).toEqual({ deleted: false });
    expect(files.keys()).toHaveLength(1);
    current = alice;
    expect(await deleteVideo(id)).toEqual({ deleted: true });
    expect(files.keys()).toHaveLength(0);
  });
});

describe("a refused video", () => {
  it("says why instead of failing silently", async () => {
    const { createVideoAction } = await import("../app/actions");
    expect(await createVideoAction(input)).toMatchObject({ ok: true }); // 20 of 30 credits
    expect(await createVideoAction(input)).toEqual({ ok: false, error: "This video needs 20 credits and you have 10." });
    expect(await db.select().from(videos)).toHaveLength(1);
  });
});
