import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "@popshorts/db/test";
import { getVideoFor, scenes, steps, user, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { fakeProviders } from "@popshorts/providers";
import type { Fault } from "@popshorts/providers";
import { memoryStorage } from "@popshorts/storage";
import { InvalidInput, createVideo, editSceneLine, expireStuck, prepareRetry, runPipeline, scrub } from "../src";
import type { PipelineDeps } from "../src";

let db: Db;
let renders = 0;
let shared = memoryStorage(); // the same files across runs of one video, as in real life
const fakeMp4 = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]);

function deps(faults: Fault[] = [], storage = shared): PipelineDeps & { storage: ReturnType<typeof memoryStorage>; sleeps: number[] } {
  const sleeps: number[] = [];
  return {
    db,
    storage,
    providers: fakeProviders(faults),
    renderer: { render: async () => (renders++, fakeMp4) },
    sleep: async (ms) => void sleeps.push(ms),
    sleeps,
  };
}

const input = { topic: "a lighthouse keeper who writes to the sea", kind: "bedtime", style: "watercolour", seconds: 15 };
const stepRows = async (id: string) => (await db.select().from(steps).where(eq(steps.videoId, id))).map((s) => ({ ...s, key: `${s.kind}${s.scene ?? ""}` }));

beforeEach(async () => {
  db = await createTestDb();
  renders = 0;
  shared = memoryStorage();
  await db.insert(user).values([
    { id: "alice", name: "Alice", email: "alice@example.com" },
    { id: "bob", name: "Bob", email: "bob@example.com" },
  ]);
});

describe("a full run", () => {
  it("makes an MP4 from a topic with fake providers", async () => {
    const d = deps();
    const id = await createVideo(db, "alice", input);
    expect(await runPipeline(d, id)).toBe("ready");
    const got = (await getVideoFor(db, "alice", id))!;
    expect(got.video.status).toBe("ready");
    expect(got.video.outputKey).toBe(`videos/${id}/final.mp4`);
    expect(got.scenes).toHaveLength(3);
    expect(got.scenes.every((s) => s.imageKey && s.audioKey && s.words && s.seconds)).toBe(true);
    expect(got.steps.every((s) => s.status === "succeeded" && s.attempts === 1 && s.provider)).toBe(true);
    expect(d.storage.keys()).toContain(`videos/${id}/final.mp4`);
    expect(renders).toBe(1);
  });
  it("hands the renderer every scene's narration, so the MP4 has sound", async () => {
    const d = deps();
    const seen: { audioUrl?: string; seconds: number }[] = [];
    d.renderer = { render: async ({ scenes: sc }) => (seen.push(...sc), fakeMp4) };
    const id = await createVideo(db, "alice", input);
    await runPipeline(d, id);
    expect(seen).toHaveLength(3);
    expect(seen.every((s) => typeof s.audioUrl === "string" && s.audioUrl.length > 0)).toBe(true);
  });
  it("uses the voice's own word timings for captions when it gives them", async () => {
    const d = deps();
    const real = [{ text: "real", start: 0.1, end: 0.4 }];
    d.providers = {
      ...d.providers,
      voice: { ...d.providers.voice, async speak(i) { return { ...(await fakeProviders().voice.speak(i)), words: real }; } },
      captions: { provider: "fake", model: "must-not-run", async words() { throw new Error("captions provider should not be called"); } },
    };
    const id = await createVideo(db, "alice", input);
    expect(await runPipeline(d, id)).toBe("ready");
    const got = (await getVideoFor(db, "alice", id))!;
    for (const s of got.scenes) expect(s.words).toEqual(real);
  });
  it("makes the number of scenes the length asks for", async () => {
    const id = await createVideo(db, "alice", { ...input, seconds: 60 });
    await runPipeline(deps(), id);
    expect((await getVideoFor(db, "alice", id))!.scenes).toHaveLength(8);
  });
  it("is safe to run twice: nothing finished is done again", async () => {
    const d = deps();
    const id = await createVideo(db, "alice", input);
    await runPipeline(d, id);
    await runPipeline(d, id);
    expect(renders).toBe(1);
    expect((await stepRows(id)).every((s) => s.attempts === 1)).toBe(true);
  });
  it("starts again after a crash that left steps running", async () => {
    const id = await createVideo(db, "alice", input);
    await db.update(steps).set({ status: "running" }).where(eq(steps.kind, "script"));
    expect(await runPipeline(deps(), id)).toBe("ready");
  });
});

describe("failures", () => {
  it("retries a transient error with doubling waits, then succeeds", async () => {
    const d = deps([{ kind: "image", scene: 2, times: 2, errorClass: "retryable" }]);
    const id = await createVideo(db, "alice", input);
    expect(await runPipeline(d, id)).toBe("ready");
    const image2 = (await stepRows(id)).find((s) => s.key === "image2")!;
    expect(image2.attempts).toBe(3);
    expect(d.sleeps).toEqual([10_000, 20_000]);
  });
  it("gives up on a transient error after the attempt limit, keeps what was made, and says which step", async () => {
    const d = deps([{ kind: "image", scene: 1, times: 99, errorClass: "retryable" }]);
    const id = await createVideo(db, "alice", input);
    expect(await runPipeline(d, id)).toBe("failed");
    const rows = await stepRows(id);
    const bad = rows.find((s) => s.key === "image1")!;
    expect(bad).toMatchObject({ status: "failed", errorClass: "retryable", attempts: 4 });
    expect(rows.find((s) => s.key === "image2")!.status).toBe("succeeded"); // others carried on
    expect(rows.find((s) => s.key === "render")!.status).toBe("waiting");
    expect(renders).toBe(0);
  });
  it("does not retry a rejected scene", async () => {
    const id = await createVideo(db, "alice", input);
    await runPipeline(deps(), id); // make scenes first
    await db.update(scenes).set({ line: "This one will FAIL the filter" }).where(eq(scenes.index, 2));
    await db.update(steps).set({ status: "waiting" }).where(eq(steps.scene, 2));
    await db.update(steps).set({ status: "waiting" }).where(eq(steps.kind, "render"));
    expect(await runPipeline(deps(), id)).toBe("failed");
    const image2 = (await stepRows(id)).find((s) => s.key === "image2")!;
    expect(image2).toMatchObject({ status: "failed", errorClass: "rejected", attempts: 2 }); // 1 earlier + 1 now
  });
  it.each(["script", "voice", "captions"] as const)("shows a forced failure in %s and recovers on Retry without redoing finished steps", async (kind) => {
    const d = deps([{ kind, times: 99, errorClass: "config" }]);
    const id = await createVideo(db, "alice", input);
    expect(await runPipeline(d, id)).toBe("failed");
    const failed = (await stepRows(id)).find((s) => s.status === "failed")!;
    expect(failed.kind).toBe(kind);
    expect(failed.errorClass).toBe("config");

    const before = Object.fromEntries((await stepRows(id)).filter((s) => s.status === "succeeded").map((s) => [s.key, s.attempts]));
    expect(await prepareRetry(db, "alice", id)).toBe(true);
    expect(await runPipeline(deps(), id)).toBe("ready");
    const after = await stepRows(id);
    for (const [k, attempts] of Object.entries(before)) expect(after.find((s) => s.key === k)!.attempts).toBe(attempts);
    expect(after.every((s) => s.status === "succeeded")).toBe(true);
  });
  it("recovers from a render failure", async () => {
    const id = await createVideo(db, "alice", input);
    const d = deps();
    d.renderer = { render: async () => { throw new Error("out of memory"); } };
    expect(await runPipeline(d, id)).toBe("failed");
    expect((await stepRows(id)).find((s) => s.key === "render")).toMatchObject({ status: "failed", attempts: 2 });
    await prepareRetry(db, "alice", id);
    expect(await runPipeline(deps(), id)).toBe("ready");
  });
});

describe("editing the wording of a failed scene", () => {
  it("redoes that scene and the render only", async () => {
    const id = await createVideo(db, "alice", input);
    await runPipeline(deps(), id);
    await db.update(scenes).set({ line: "Please FAIL" }).where(eq(scenes.index, 2));
    await db.update(steps).set({ status: "waiting" }).where(eq(steps.scene, 2));
    await db.update(steps).set({ status: "waiting" }).where(eq(steps.kind, "render"));
    expect(await runPipeline(deps(), id)).toBe("failed");

    expect(await editSceneLine(db, "alice", id, 2, "The sea answered, softly.")).toBe(true);
    expect(await runPipeline(deps(), id)).toBe("ready");
    const rows = await stepRows(id);
    expect(rows.find((s) => s.key === "image1")!.attempts).toBe(1); // untouched scenes were not redone
    expect(rows.find((s) => s.key === "script")!.attempts).toBe(1);
    expect(renders).toBe(2);
  });
});

describe("rules for who may do what", () => {
  it("does not let another user retry or edit", async () => {
    const id = await createVideo(db, "alice", input);
    await runPipeline(deps([{ kind: "script", times: 99, errorClass: "config" }]), id);
    expect(await prepareRetry(db, "bob", id)).toBe(false);
    expect(await editSceneLine(db, "bob", id, 1, "Hello there")).toBe(false);
    expect((await db.select().from(videos).where(eq(videos.id, id)))[0].status).toBe("failed");
  });
  it("only retries a failed video", async () => {
    const id = await createVideo(db, "alice", input);
    expect(await prepareRetry(db, "alice", id)).toBe(false); // still making
  });
  it("rejects bad input", async () => {
    await expect(createVideo(db, "alice", { ...input, topic: " " })).rejects.toThrow(InvalidInput);
    await expect(createVideo(db, "alice", { ...input, seconds: 45 })).rejects.toThrow(InvalidInput);
    await expect(createVideo(db, "alice", { ...input, kind: "horror" })).rejects.toThrow(InvalidInput);
    await expect(createVideo(db, "alice", { ...input, topic: "x".repeat(401) })).rejects.toThrow(InvalidInput);
  });
  it("keeps keys out of error messages", () => {
    expect(scrub("failed with key sk_live_abcdefghijklmnopqrstuvwxyz0123456789")).toContain("[removed]");
    expect(scrub("ab ".repeat(200))).toHaveLength(300);
  });
});

describe("a video whose job died", () => {
  const later = () => new Date(Date.now() + 26 * 60 * 60_000); // past any clock or time zone offset
  it("is failed with a Retry, and the other steps cannot carry on by themselves", async () => {
    const id = await createVideo(db, "alice", input);
    expect(await expireStuck(db, "alice", id, later())).toEqual([id]);
    const rows = await stepRows(id);
    expect(rows.filter((s) => s.status === "failed").map((s) => s.key)).toEqual(["script"]);
    expect(rows.filter((s) => s.status === "canceled")).toHaveLength(rows.length - 1);
    expect(await runPipeline(deps(), id)).toBe("failed");
    expect(await prepareRetry(db, "alice", id)).toBe(true);
    expect(await runPipeline(deps(), id)).toBe("ready");
  });
  it("leaves a recent, finished or someone else's video alone", async () => {
    const id = await createVideo(db, "alice", input);
    await db.update(videos).set({ updatedAt: new Date() }).where(eq(videos.id, id));
    expect(await expireStuck(db, "alice", id, new Date(Date.now() + 60_000))).toEqual([]);
    expect(await expireStuck(db, "bob", id, later())).toEqual([]);
    await runPipeline(deps(), id);
    expect(await expireStuck(db, "alice", undefined, later())).toEqual([]);
    expect(await expireStuck(db, "alice", "not-an-id", later())).toEqual([]);
  });
});
